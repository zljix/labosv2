<?php
declare(strict_types=1);
namespace Labos;

// Canonical encoding binds an idempotency key to the exact submitted document.
// Object keys are sorted; arrays (including wire routes and answers) retain order.
function canonicalJson(mixed $value): string
{
    $sort = function (mixed $v) use (&$sort): mixed {
        if ($v instanceof \stdClass) { $items = get_object_vars($v); ksort($items, SORT_STRING); $out = new \stdClass(); foreach ($items as $k => $item) $out->{$k} = $sort($item); return $out; }
        if (is_array($v)) return array_map($sort, $v);
        return $v;
    };
    return json_encode($sort($value), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
}

function workSummary(array $row, ?array $grading = null): array
{
    return ['id' => (int)$row['id'], 'assignmentId' => (int)$row['assignment_id'], 'studentId' => (int)$row['student_id'],
        'number' => (int)$row['attempt_number'], 'status' => $row['status'], 'revision' => (int)$row['current_revision'],
        'createdAt' => utcTime($row['created_at']), 'savedAt' => utcTime($row['updated_at']),
        'grading' => $grading ?? ['status' => 'not_enabled', 'points' => null]];
}

function accessibleAttempt(\PDO $pdo, array $actor, mixed $value): array
{
    $row = query($pdo, 'SELECT w.*, a.class_id FROM school_attempts w JOIN class_assignments a ON a.id=w.assignment_id WHERE w.id=?', [targetId($value)])->fetch();
    if (!$row || ($actor['role'] === 'student' && (int)$row['student_id'] !== (int)$actor['id'])) fail(403, 'forbidden', 'Nemaš pristup tom radu.');
    readAssignment($pdo, $actor, $row['assignment_id']);
    return $row;
}

// A submission is immutable even when a teacher opens a new attempt.
function previousProjectSnapshot(\PDO $pdo, int $attemptId, ?int $submissionId = null): ?array
{
    $sql = "SELECT s.id,s.revision,x.project FROM school_attempts current_work
        JOIN class_assignments current_assignment ON current_assignment.id=current_work.assignment_id
        JOIN task_versions target ON target.id=current_assignment.task_version_id
        JOIN school_tasks current_task ON current_task.id=target.task_id
        JOIN school_tasks prior_task ON prior_task.task_key=CONCAT('iot2/',JSON_UNQUOTE(JSON_EXTRACT(target.definition,'$.previousUnit')))
        JOIN task_versions prior_version ON prior_version.task_id=prior_task.id
        JOIN class_assignments prior_assignment ON prior_assignment.task_version_id=prior_version.id AND prior_assignment.class_id=current_assignment.class_id
        JOIN school_attempts prior_work ON prior_work.assignment_id=prior_assignment.id AND prior_work.student_id=current_work.student_id
        JOIN school_submissions s ON s.attempt_id=prior_work.id
        JOIN work_snapshots x ON x.attempt_id=s.attempt_id AND x.revision=s.revision
        WHERE current_work.id=? AND current_task.task_key LIKE 'iot2/I%' AND prior_work.status='locked'";
    $params=[$attemptId];
    if($submissionId!==null){$sql.=' AND s.id=?';$params[]=$submissionId;}
    $row=query($pdo,$sql.' ORDER BY s.submitted_at DESC,s.id DESC LIMIT 1',$params)->fetch();
    return $row ?: null;
}

function previousProject(\PDO $pdo, array $actor, mixed $attemptId): array
{
    if($actor['role']!=='student')fail(403,'student_required','Prijavi se kao učenik kojem pripada dodjela.');
    $attempt=accessibleAttempt($pdo,$actor,$attemptId);
    $row=previousProjectSnapshot($pdo,(int)$attempt['id']);
    if(!$row)fail(404,'previous_project','Za prethodni dvosat još nema tvoje zaključane predaje u ovom razredu. Možeš učitati početni primjer.');
    return ['submissionId'=>(int)$row['id'],'revision'=>(int)$row['revision'],'work'=>json_decode($row['project'],false,64,JSON_THROW_ON_ERROR)->work];
}

function readAttempt(\PDO $pdo, array $actor, mixed $value, mixed $revision = null): array
{
    $row = accessibleAttempt($pdo, $actor, $value);
    $rev = $revision === null ? (int)$row['current_revision'] : targetId($revision);
    $snapshot = query($pdo, 'SELECT revision, project, content_hash, created_at FROM work_snapshots WHERE attempt_id=? AND revision=?', [$row['id'], $rev])->fetch();
    if (!$snapshot) fail(404, 'revision_missing', 'Ta spremljena revizija ne postoji.');
    $student = query($pdo, 'SELECT id, username, display_name FROM users WHERE id=?', [$row['student_id']])->fetch();
    $grading = snapshotGrading($pdo, (int)$row['id'], $rev);
    return ['attempt' => workSummary($row, $rev === (int)$row['current_revision'] ? $grading : snapshotGrading($pdo, (int)$row['id'], (int)$row['current_revision'])), 'assignment' => readAssignment($pdo, $actor, $row['assignment_id']),
        'student' => ['id' => (int)$student['id'], 'username' => $student['username'], 'displayName' => $student['display_name']],
        'submission' => attemptSubmission($pdo, (int)$row['id']), 'reopening' => attemptReopening($pdo, (int)$row['id']),
        'snapshot' => ['revision' => (int)$snapshot['revision'], 'contentHash' => $snapshot['content_hash'], 'savedAt' => utcTime($snapshot['created_at']),
            'grading' => $grading, 'project' => json_decode($snapshot['project'], false, 64, JSON_THROW_ON_ERROR)]];
}

function applyWorkIdentity(\stdClass $p, string $studentName, string $className): void
{
    foreach (['urs-vjezba.json', 'vjezba.json'] as $workFile) {
        if (!isset($p->files->{$workFile})) continue;
        $work = json_decode($p->files->{$workFile}, false, 32);
        if ($work instanceof \stdClass) {
            $work->student = $studentName; $work->group = $className;
            $p->files->{$workFile} = json_encode($work, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        }
    }
    if (isset($p->radio->peer) && $p->radio->peer instanceof \stdClass) applyWorkIdentity($p->radio->peer, $studentName, $className);
}

function newAttemptDocument(\stdClass $p, array $assignment, string $studentName): string
{
    if (in_array($p->format ?? '', ['labos-plc-panel','labos-putanje4'], true)) {
        $p->id = bin2hex(random_bytes(16));
        $p->target = $assignment['target'];
        return canonicalJson($p);
    }
    $p->id = bin2hex(random_bytes(16)); $p->revision = 0;
    $p->createdAt = $p->updatedAt = gmdate('Y-m-d\TH:i:s\Z');
    unset($p->files->{'school-attempt.json'});
    $record = $assignment; unset($record['starter']);
    $p->files->{'school-assignment.json'} = json_encode(['format' => 'labosv2-assignment-copy', 'version' => 1, 'assignment' => $record], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    applyWorkIdentity($p, $studentName, $assignment['className']);
    return canonicalJson($p);
}

function beginAttempt(\PDO $pdo, array $actor, array $body): array
{
    if ($actor['role'] !== 'student') fail(403, 'student_required', 'Nastavnik otvara početnu kopiju bez učeničkog pokušaja.');
    $assignment = readAssignment($pdo, $actor, $body['assignmentId'] ?? null);
    return transaction($pdo, function () use ($pdo, $actor, $assignment) {
        $actor = lockActor($pdo, $actor);
        if ($actor['role'] !== 'student') fail(403, 'student_required', 'Rad je vezan uz učenički račun.');
        schoolClass($pdo, $actor, $assignment['classId'], false, true);
        $assignment = readAssignment($pdo, $actor, $assignment['id'], true);
        $row = query($pdo, 'SELECT * FROM school_attempts WHERE assignment_id=? AND student_id=? ORDER BY attempt_number DESC LIMIT 1 FOR UPDATE', [$assignment['id'], $actor['id']])->fetch();
        if (!$row) {
            if (isset($assignment['task']['definition']['bench'])) fail(422, 'task_archived', 'Fizička postaja je arhivirana i nije dostupna za novi pokušaj.');
            $p = json_decode(json_encode($assignment['starter'], JSON_THROW_ON_ERROR), false, 64, JSON_THROW_ON_ERROR);
            $document = newAttemptDocument($p, $assignment, $actor['display_name']);
            query($pdo, 'INSERT INTO school_attempts (assignment_id, student_id, current_revision) VALUES (?, ?, 1)', [$assignment['id'], $actor['id']]);
            $id = (int)$pdo->lastInsertId();
            query($pdo, 'INSERT INTO work_snapshots (attempt_id, revision, base_revision, request_key, project, content_hash) VALUES (?, 1, 0, ?, ?, ?)', [$id, 'initial-snapshot', $document, hash('sha256', $document)]);
            enqueueGrading($pdo, $id, 1, 'initial-snapshot');
            audit($pdo, (int)$actor['id'], (int)$actor['id'], 'attempt.started', ['attemptId' => $id, 'assignmentId' => $assignment['id']]);
        } else $id = (int)$row['id'];
        return readAttempt($pdo, $actor, $id);
    });
}

function validatePlcWork(mixed $p, \stdClass $initial): void
{
    if (!$p instanceof \stdClass || strlen(canonicalJson($p)) > 524288) fail(422,'plc_project','Predaj PLC projekt do 512 KiB.');
    foreach (['id','target','format','version','model','rubric','exercise'] as $key) {
        if (($p->{$key} ?? null) !== $initial->{$key}) fail(422,'project_target','Rad mora pripadati ovoj dodjeli i modelu panela.');
    }
    if (!in_array($p->language ?? null,['LAD','FBD'],true) || ($initial->target !== 'plc-choice' && $initial->target !== 'plc-' . strtolower($p->language))) fail(422,'project_target','Odaberi jezik ove dodjele.');
    $allowed = ['id','target','format','version','model','rubric','exercise','language','wires','program','prediction','events','series'];
    if (array_diff(array_keys(get_object_vars($p)),$allowed)) fail(422,'plc_project','Snimka sadrži nepoznata polja.');
    $list = fn($v, int $n) => is_array($v) && array_is_list($v) && count($v) <= $n;
    if (!$list($p->wires ?? null,150) || !$list($p->program->lad ?? null,48) || !$list($p->program->fbd ?? null,160) || !$list($p->events ?? null,2400)) fail(422,'plc_project','Previše vodova, mreža, blokova ili radnji.');
    foreach ($p->wires as $wire) {
        if (!$list($wire,2) || count($wire)!==2 || !is_string($wire[0]) || !is_string($wire[1]) || $wire[0]===$wire[1] || max(strlen($wire[0]),strlen($wire[1]))>16) fail(422,'plc_wire','Provjeri krajeve spojnog voda.');
    }
    foreach ([$p->program->lad,$p->program->fbd] as $graph) {
        $ids=[];
        foreach ($graph as $part) {
            if (!$part instanceof \stdClass || !is_string($part->id ?? null) || !preg_match('/^[A-Za-z][A-Za-z0-9_-]{0,31}$/D',$part->id) || isset($ids[$part->id])) fail(422,'plc_element','Oznake elemenata moraju biti valjane i jedinstvene.');
            $ids[$part->id]=true;
        }
    }
    foreach ($p->program->lad as $rung) {
        if (!$list($rung->groups ?? null,24)) fail(422,'plc_rung','Neispravna LAD mreža.');
        foreach ($rung->groups as $group) if (!$list($group,12)) fail(422,'plc_rung','Previše paralelnih kontakata.');
    }
    foreach ($p->program->fbd as $node) if (!$list($node->inputs ?? null,2)) fail(422,'plc_block','Provjeri priključke FBD bloka.');
    $records=[$p->events];
    if (isset($p->series)) {
        if ($p->exercise!=='PLC10' || !$p->series instanceof \stdClass || array_diff(array_keys(get_object_vars($p->series)), ['normal','interrupted'])) fail(422,'plc_events','Neispravne spremljene serije.');
        foreach ($p->series as $record) $records[]=$record;
    }
    foreach ($records as $record) {
        if (!$list($record,2400)) fail(422,'plc_events','Predug zapis serije.');
        $cycles=0;
        foreach ($record as $event) {
            if (!is_int($event->cycles ?? null) || $event->cycles<1 || !is_bool($event->controls->power ?? null)) fail(422,'plc_events','Zapis ciklusa nije valjan.');
            $cycles+=$event->cycles;
        }
        if ($cycles>3600) fail(422,'plc_events','Predug pokus.');
    }
    if (!in_array($p->prediction->output ?? null,['','0','1'],true) || !in_array($p->prediction->lamp ?? null,['','0','1'],true) || !is_string($p->prediction->terminal ?? null) || strlen($p->prediction->terminal)>32) fail(422,'plc_project','Provjeri trajanje pokusa i odgovore dijagnostike.');
}

// Structural and size checks only. The snapshot is data, never evaluated here.
// Behavioural grading and full simulator validation are separate authorities.
function validateWorkProject(mixed $p, \stdClass $initial, int $depth = 0, int &$total = 0): void
{
    if (($initial->format ?? '') === 'labos-putanje4') {
        if (!$p instanceof \stdClass || ($p->format ?? '') !== $initial->format || ($p->version ?? null) !== 1 ||
            ($p->id ?? null) !== $initial->id || ($p->target ?? '') !== 'postaja4' || !($p->work ?? null) instanceof \stdClass)
            fail(422,'project_target','Projekt mora pripadati dodijeljenoj postaji.');
        $w = $p->work;
        if (($w->format ?? null) !== 1 || ($w->path ?? '') !== $initial->work->path || ($w->unit ?? '') !== $initial->work->unit)
            fail(422,'project_target','Snimka mora pripadati dodijeljenoj putanji i vježbi.');
        if (str_starts_with($w->unit,'Š-')) {
            $bench=$w->bench??null;
            if(!$bench instanceof \stdClass || !is_array($bench->rows??null) || !array_is_list($bench->rows) ||
                count($bench->rows)>24 || !is_string($bench->result??null) || strlen($bench->result)>160)
                fail(422,'bench_table','Provjeri zapis mjerne tablice.');
            foreach($bench->rows as $r)foreach(['label'=>480,'first'=>160,'second'=>160] as $k=>$max)
                if(!is_string($r->$k??null)||strlen($r->$k)>$max)fail(422,'bench_row','Provjeri oznake i vrijednosti mjernih parova.');
            foreach($bench->rows as $r)if(isset($r->observation)&&(!is_string($r->observation)||strlen($r->observation)>1600))
                fail(422,'bench_row','Opažanje može imati do 400 znakova.');
            $files=$w->attachments??[]; $names=[]; $total=0;
            if(!is_array($files)||!array_is_list($files)||count($files)>12)fail(422,'bench_files','Dozvoljeno je najviše 12 priloga.');
            foreach($files as $f){
                $name=$f->name??null;$data=$f->data??null;$role=$f->role??'';
                if(!is_string($name)||trim($name)===''||!preg_match('/^.{1,150}$/usD',$name)||in_array($name,['.','..'],true)||
                    preg_match('~[\\\\/\x00-\x1f]~',$name)||isset($names[$name])||!is_string($role)||!preg_match('/^.{0,100}$/usD',$role)||
                    !is_string($data)||strlen($data)>4194304)fail(422,'bench_file','Provjeri naziv, vrstu i sadržaj priloga.');
                $decoded=base64_decode($data,true);
                if($decoded===false||$decoded===''||base64_encode($decoded)!==$data)fail(422,'bench_file','Prilog je prazan ili neispravan.');
                $total+=strlen($decoded);$names[$name]=true;
            }
            if($total>3145728)fail(413,'bench_files','Prilozi zajedno mogu zauzeti do 3 MiB.');
        }
        foreach (['source','model','api','orm','note'] as $name)
            if (!is_string($w->$name ?? null) || strlen($w->$name) > 600000) fail(422,'project_files','Provjeri izvor i zaključak.');
        foreach (['frames'=>200,'baseline'=>200,'logs'=>100,'checks'=>0] as $name=>$limit)
            if (!is_array($w->$name ?? null) || !array_is_list($w->$name) || count($w->$name)>$limit) fail(422,'project_trace','Provjeri broj zapisa pokusa.');
        if ($w->unit === 'Z2.2') {
            if (property_exists($w,'prediction') && (!is_string($w->prediction) || !preg_match('/^.{0,2000}$/usD',$w->prediction)))
                fail(422,'project_trace','Predviđanje može imati do 2000 znakova.');
            if (property_exists($w,'temperatureB')) {
                if (!is_array($w->temperatureB) || !array_is_list($w->temperatureB) || count($w->temperatureB)>200)
                    fail(422,'project_trace','Provjeri zapis pokusa B.');
                foreach ($w->temperatureB as $frame)
                    if (!(($frame->input ?? null) instanceof \stdClass) || !(($frame->output ?? null) instanceof \stdClass))
                        fail(422,'project_trace','U zapisu pokusa B nedostaju ulazi ili izlazi.');
            }
        }
        if (!($w->inputs ?? null) instanceof \stdClass || !($w->request ?? null) instanceof \stdClass ||
            !in_array($w->request->metoda ?? '', ['GET','POST','PUT','DELETE'], true) || !is_string($w->request->putanja ?? null) || !is_string($w->request->tekst ?? null))
            fail(422,'project_request','Provjeri ulaze i zahtjev.');
        if (in_array($w->unit,['Z5.1','Z5.2','Z5.4','U9.1','U9.2','U9.3'],true)) {
            $s=$w->station??null;
            if (!is_array($s->ops??null)||!array_is_list($s->ops)||count($s->ops)>80||!is_string($s->answer??null)||strlen($s->answer)>720)
                fail(422,'project_trace','Provjeri zapis dvosata.');
            foreach($s->ops as $o){
                $rest=str_starts_with($w->unit,'Z');
                $ok=match($o->kind??''){
                    'send'=>$rest&&in_array($o->node??null,['P1','P2'],true)&&is_numeric($o->temp??null)&&!is_string($o->temp)&&is_finite($o->temp)&&is_numeric($o->rh??null)&&!is_string($o->rh)&&is_finite($o->rh)&&is_int($o->time??null)&&$o->time>=0&&$o->time<=9007199254740991,
                    'get'=>$rest&&is_string($o->id??null)&&preg_match('/^[A-Za-z0-9-]{1,24}$/D',$o->id),
                    'light'=>!$rest&&is_int($o->width??null)&&$o->width>=0&&$o->width<=20&&in_array($o->interval??null,[100,200,500],true)&&is_int($o->predicted??null)&&$o->predicted>=0&&$o->predicted<=20,
                    default=>false
                };
                if(!$ok)fail(422,'project_trace','Nevaljan ulaz pokusa.');
            }
        }
        if ($w->unit === 'Z5.3') {
            if (!is_array($w->trials ?? null) || !array_is_list($w->trials) || count($w->trials) > 100 ||
                !in_array($w->interpretation ?? null, ['', 'retained', 'replaced', 'removed'], true))
                fail(422,'project_trace','Provjeri dnevnik i tumačenje pokusa.');
            foreach ($w->trials as $trial) {
                if (!$trial instanceof \stdClass || !in_array($trial->method ?? null, ['POST','GET'],true) ||
                    (!is_int($trial->value ?? null) && !is_float($trial->value ?? null)) || !is_finite($trial->value) ||
                    ($trial->method === 'GET' && (!is_int($trial->value) || $trial->value < 1 || $trial->value > 9007199254740991)) ||
                    !in_array($trial->predictedStatus ?? null, [200,201,400,404],true) ||
                    !is_int($trial->predictedCount ?? null) || $trial->predictedCount < 0 || $trial->predictedCount > 100)
                    fail(422,'project_trace','Provjeri zahtjev i predviđanje u dnevniku.');
            }
        }
        if (isset($w->experiments)) {
            if (!$w->experiments instanceof \stdClass) fail(422,'project_experiment','Neispravan par pokusa.');
            foreach ($w->experiments as $slot=>$e) {
                if (!in_array($slot,['A','B'],true) || !$e instanceof \stdClass) fail(422,'project_experiment','Odaberi pokus A ili B.');
                if (str_starts_with($w->unit,'I')) {
                    if (($e->kind??'')!=='web' || !($e->request??null) instanceof \stdClass ||
                        !in_array($e->request->metoda??'', ['GET','POST','PUT','DELETE'],true) ||
                        !is_string($e->request->putanja??null) || strlen($e->request->putanja)>8192 ||
                        !is_string($e->request->tekst??null) || strlen($e->request->tekst)>64000) fail(422,'project_experiment','Provjeri zahtjev spremljenog pokusa.');
                    $fields=['model','api','orm'];
                } else {
                    if (($e->kind??'')!=='koraci' || !is_array($e->inputs??null) || !array_is_list($e->inputs) ||
                        count($e->inputs)<1 || count($e->inputs)>200) fail(422,'project_experiment','Pokus treba imati od 1 do 200 koraka.');
                    foreach ($e->inputs as $input) {
                        if (!$input instanceof \stdClass || count(get_object_vars($input))>20) fail(422,'project_experiment','Nevaljani ulazi pokusa.');
                        foreach ($input as $k=>$v) if (strlen($k)>256 || (is_string($v) ? strlen($v)>1024 : !(is_int($v)||is_float($v)||is_bool($v)||$v===null))) fail(422,'project_experiment','Nevaljana vrijednost ulaza pokusa.');
                    }
                    $fields=['source'];
                }
                foreach ($fields as $field) if (!is_string($e->$field??null) || strlen($e->$field)>600000) fail(422,'project_experiment','Provjeri izvor spremljenog pokusa.');
            }
        }
        foreach (['bytes','importedStart'] as $field) {
            if(!isset($w->$field))continue;
            if($field==='importedStart' && ($w->unit!=='I6.1' || isset($w->previousSubmission)))
                fail(422,'project_database','Odaberi jedan početni izvor projekta.');
            if (!is_string($w->$field) || strlen($w->$field)>1398104) fail(422,'project_database','Baza je prevelika.');
            $db=base64_decode($w->$field,true);
            if ($db===false || !str_starts_with($db, "SQLite format 3\0") || strlen($db)>1048576) fail(422,'project_database','Nevaljana baza SQLite.');
        }
        return;
    }
    if (($initial->format ?? '') === 'labos-plc-panel') {
        validatePlcWork($p, $initial);
        return;
    }
    if (!$p instanceof \stdClass || ($p->format ?? '') !== 'esp32-micropython-lab' || !in_array($p->schemaVersion ?? null, [3, 4], true)
        || ($p->id ?? null) !== $initial->id || !is_string($p->title ?? null) || trim($p->title) === '' || preg_match_all('/./us', $p->title) > 100
        || !is_int($p->revision ?? null) || $p->revision < 0 || $p->revision > 9007199254740991) fail(422, 'project', 'Projekt ili njegova oznaka nisu valjani.');
    foreach (['board', 'language', 'runtimeProfile', 'entryFile', 'nodeId', 'target'] as $key) {
        if (!property_exists($p, $key) || canonicalJson($p->{$key}) !== canonicalJson($initial->{$key})) fail(422, 'project_target', 'Ova vježba zahtijeva dodijeljenu pločicu i jezik. Drugi cilj otvori kao zasebni lokalni projekt.');
    }
    foreach (['createdAt', 'updatedAt'] as $key) if (!is_string($p->{$key} ?? null) || strlen($p->{$key}) > 40 || strtotime($p->{$key}) === false) fail(422, 'project', 'Datum projekta nije valjan.');
    if (!$p->files instanceof \stdClass || !is_string($p->files->{$p->entryFile} ?? null) || count(get_object_vars($p->files)) > 64) fail(422, 'project_files', 'Nedostaje početna datoteka ili ima previše datoteka.');
    $seen = [];
    foreach (get_object_vars($p->files) as $path => $text) {
        if (strlen($path) > 100 || !preg_match('~^(?:[A-Za-z_][A-Za-z0-9_-]*/)*[A-Za-z_][A-Za-z0-9_-]*\.(py|ino|h|hpp|c|cpp|txt|md|json)$~D', $path)
            || preg_match('~(?:^|/)(?:machine\.py|_lab\.py|project\.json|__proto__|constructor|prototype)(?:/|$)~i', $path)
            || isset($seen[strtolower($path)]) || !is_string($text) || strlen($text) > 131072) fail(422, 'project_files', 'Putanja ili veličina datoteke nije dopuštena.');
        $seen[strtolower($path)] = true; $total += strlen($text);
    }
    if ($total > 1048576) fail(413, 'project_size', 'Datoteke obaju čvorova mogu imati ukupno najviše 1 MiB.');
    $s = $p->settings ?? null;
    if (!$s instanceof \stdClass || !is_string($s->activeFile ?? null) || !isset($p->files->{$s->activeFile}) || !in_array($s->theme ?? null, ['light', 'dark'], true)
        || !is_int($s->fontSize ?? null) || $s->fontSize < 12 || $s->fontSize > 24 || !is_bool($s->powered ?? null) || !is_bool($s->swapped ?? null)
        || !is_string($s->example ?? null) || strlen($s->example) > 160) fail(422, 'project_settings', 'Postavke projekta nisu valjane.');
    $c = $p->circuit ?? null;
    if (!$c instanceof \stdClass || !is_array($c->components ?? null) || !is_array($c->wires ?? null) || count($c->components) > 40 || count($c->wires) > 200
        || !in_array($c->kind ?? null, ['editable', 'stage0-fixture'], true) || ($c->kind === 'editable' && ($c->modelVersion ?? null) !== 1)) fail(422, 'project_circuit', 'Sklop može imati do 40 komponenti i 200 vodiča.');
    $ids = [];
    foreach (array_merge($c->components, $c->wires) as $item) {
        if (!$item instanceof \stdClass || !is_string($item->id ?? null) || !preg_match('/^[a-zA-Z0-9_-]{1,80}$/D', $item->id) || isset($ids[$item->id])) fail(422, 'project_circuit', 'Oznake sklopa nisu valjane ili se ponavljaju.');
        $ids[$item->id] = true;
    }
    foreach ($c->components as $part) if (!is_string($part->kind ?? null) || !is_string($part->label ?? null) || strlen($part->label) > 240 || !$part->properties instanceof \stdClass
        || !is_numeric($part->x ?? null) || !is_numeric($part->y ?? null) || abs((float)$part->x) > 10000 || abs((float)$part->y) > 10000 || !in_array($part->rotation ?? null, [0, 90, 180, 270], true)) fail(422, 'project_circuit', 'Komponenta nije valjana.');
    foreach ($c->wires as $wire) if (!is_array($wire->points ?? null) || count($wire->points) > 24 || !$wire->from instanceof \stdClass || !$wire->to instanceof \stdClass) fail(422, 'project_circuit', 'Vodič nije valjan.');
    if ($p->schemaVersion === 4) {
        if ($depth || ($p->radio->version ?? null) !== 1 || !($initial->radio->peer ?? null) instanceof \stdClass) fail(422, 'project_radio', 'Vježba ne podržava tu mrežu čvorova.');
        validateWorkProject($p->radio->peer ?? null, $initial->radio->peer, 1, $total);
    } elseif (isset($p->radio) || isset($initial->radio)) fail(422, 'project_radio', 'Sačuvaj oba čvora dodijeljene vježbe.');
}

function matchesCollectionPart(mixed $value, array $identities): bool
{
    if (in_array($value, $identities, true)) return true;
    if (!is_string($value)) return false;
    $part = json_decode($value);
    if (!($part instanceof \stdClass) || ($part->track ?? null) !== 'iot' || ($part->exercise ?? null) !== 'V2.3'
        || !in_array($part->networkMode ?? null, ['http', 'mqtt'], true)) return false;
    unset($part->networkMode);
    foreach ($identities as $identity) if (canonicalJson($part) === canonicalJson(json_decode($identity))) return true;
    return false;
}

function saveAttempt(\PDO $pdo, array $actor, array $body): array
{
    $prior = accessibleAttempt($pdo, $actor, $body['attemptId'] ?? null);
    if ($actor['role'] !== 'student' || (int)$prior['student_id'] !== (int)$actor['id']) fail(403, 'forbidden', 'Samo učenik sprema vlastiti otvoreni rad.');
    $expected = $body['expectedRevision'] ?? null; $key = $body['requestKey'] ?? null;
    if (!is_int($expected) || $expected < 1 || $expected > 4294967294 || !is_string($key) || !preg_match('/^[A-Za-z0-9-]{16,80}$/D', $key)) fail(422, 'revision', 'Pošalji potvrđenu reviziju i jedinstvenu oznaku spremanja.');
    $p = $body['project'] ?? null;
    $initial = json_decode(query($pdo, 'SELECT project FROM work_snapshots WHERE attempt_id=? AND revision=1', [$prior['id']])->fetchColumn(), false, 64, JSON_THROW_ON_ERROR);
    validateWorkProject($p, $initial);
    if (($p->format ?? '')==='labos-putanje4' && isset($p->work->previousSubmission)) {
        $id=$p->work->previousSubmission;
        if(!is_int($id)||$id<1||!previousProjectSnapshot($pdo,(int)$prior['id'],$id))
            fail(422,'previous_project','Prethodna predaja mora pripadati tvojoj vježbi i razredu.');
    }
    if (isset($initial->files->{'zbirka.json'})) {
        $manifest = $initial->files->{'godisnji-plan.json'} ?? null;
        $fixed = ['school-assignment.json'];
        if ($manifest !== null) {
            $fixed[] = 'godisnji-plan.json';
            $identities = json_decode($manifest, true, 16, JSON_THROW_ON_ERROR)['identities'];
        } else {
            $identities = [$initial->files->{'zbirka.json'}];
        }
        if (!matchesCollectionPart($p->files->{'zbirka.json'} ?? null, $identities))
            fail(422,'collection_identity','Odabrani dio ne pripada dodijeljenom dvosatu.');
        foreach ($fixed as $field)
            if (($p->files->{$field} ?? null) !== $initial->files->{$field}) fail(422,'collection_identity','Spremi sadržaj unutar dodijeljene zbirke i izvedbe.');
    }
    if (isset($p->files)) unset($p->files->{'school-attempt.json'});
    $document = canonicalJson($p); $hash = hash('sha256', $document);
    $limit=($initial->format??'')==='labos-putanje4' && str_starts_with($initial->work->unit,'Š-') ? 5242880 : 3145728;
    if (strlen($document) > $limit) fail(413, 'project_size', 'Snimka projekta prelazi dopuštenu veličinu.');
    return transaction($pdo, function () use ($pdo, $actor, $prior, $expected, $key, $document, $hash) {
        $actor = lockActor($pdo, $actor); schoolClass($pdo, $actor, $prior['class_id'], false, true);
        $row = query($pdo, 'SELECT * FROM school_attempts WHERE id=? FOR UPDATE', [$prior['id']])->fetch();
        if ($actor['role'] !== 'student' || (int)$row['student_id'] !== (int)$actor['id']) fail(403, 'forbidden', 'Nemaš pristup tom radu.');
        readAssignment($pdo, $actor, $row['assignment_id']);
        $same = query($pdo, 'SELECT revision, base_revision, content_hash, created_at FROM work_snapshots WHERE attempt_id=? AND request_key=?', [$row['id'], $key])->fetch();
        if ($same && ((int)$same['base_revision'] !== $expected || !hash_equals($same['content_hash'], $hash))) fail(409, 'request_reused', 'Oznaka spremanja već je korištena za drugi sadržaj.');
        if (!$same) {
            if ($row['status'] !== 'in_progress') fail(409, 'attempt_locked', 'Ovaj rad je zaključan. Lokalni rad sačuvaj izvozom.');
            if ((int)$row['current_revision'] !== $expected) fail(409, 'revision_conflict', 'Na poslužitelju postoji novija revizija. Pregledaj obje verzije prije nastavka.');
            $revision = $expected + 1;
            query($pdo, 'INSERT INTO work_snapshots (attempt_id, revision, base_revision, request_key, project, content_hash) VALUES (?, ?, ?, ?, ?, ?)', [$row['id'], $revision, $expected, $key, $document, $hash]);
            query($pdo, 'UPDATE school_attempts SET current_revision=?, updated_at=CURRENT_TIMESTAMP(6) WHERE id=?', [$revision, $row['id']]);
            enqueueGrading($pdo, (int)$row['id'], $revision, $key);
            $same = query($pdo, 'SELECT revision, content_hash, created_at FROM work_snapshots WHERE attempt_id=? AND revision=?', [$row['id'], $revision])->fetch();
        }
        return ['attemptId' => (int)$row['id'], 'revision' => (int)$same['revision'], 'currentRevision' => (int)query($pdo, 'SELECT current_revision FROM school_attempts WHERE id=?', [$row['id']])->fetchColumn(),
            'contentHash' => $same['content_hash'], 'savedAt' => utcTime($same['created_at'])];
    });
}

function attemptRevisions(\PDO $pdo, array $actor, mixed $value, mixed $before = null): array
{
    $row = accessibleAttempt($pdo, $actor, $value); $limit = $before === null ? (int)$row['current_revision'] + 1 : targetId($before);
    $rows = query($pdo, 'SELECT revision, content_hash, created_at FROM work_snapshots WHERE attempt_id=? AND revision<? ORDER BY revision DESC LIMIT 101', [$row['id'], $limit])->fetchAll();
    $more = count($rows) > 100; $rows = array_slice($rows, 0, 100);
    return ['revisions' => array_map(fn($s) => ['revision' => (int)$s['revision'], 'contentHash' => $s['content_hash'], 'savedAt' => utcTime($s['created_at'])], $rows), 'hasMore' => $more];
}

function latestAttemptJobs(\PDO $pdo, array $ids): array
{
    $jobs = [];
    if ($ids) foreach (query($pdo, 'SELECT j.* FROM grading_jobs j JOIN school_attempts w ON w.id=j.attempt_id AND w.current_revision=j.revision WHERE j.id IN (SELECT MAX(id) FROM grading_jobs WHERE attempt_id IN (' . implode(',',array_fill(0,count($ids),'?')) . ') GROUP BY attempt_id,revision)', $ids)->fetchAll() as $job) $jobs[(int)$job['attempt_id']]=$job;
    return $jobs;
}

function classWork(\PDO $pdo, array $actor, mixed $assignmentId, mixed $after = null): array
{
    requireStaff($actor); $a = readAssignment($pdo, $actor, $assignmentId); $start = $after === null ? 0 : targetId($after);
    $rows = query($pdo, 'SELECT u.id AS user_id, u.username, u.display_name, u.active, w.* FROM class_students m JOIN users u ON u.id=m.student_id LEFT JOIN school_attempts w ON w.student_id=u.id AND w.assignment_id=? AND w.attempt_number=(SELECT MAX(newest.attempt_number) FROM school_attempts newest WHERE newest.student_id=u.id AND newest.assignment_id=w.assignment_id) WHERE m.class_id=? AND u.id>? ORDER BY u.id LIMIT 201', [$a['id'], $a['classId'], $start])->fetchAll();
    $more = count($rows) > 200; $rows = array_slice($rows, 0, 200);
    $ids = array_values(array_filter(array_column($rows, 'id'))); $submissions = [];
    if ($rows) foreach (query($pdo, 'SELECT s.*, w.student_id FROM school_submissions s JOIN school_attempts w ON w.id=s.attempt_id WHERE w.assignment_id=? AND w.student_id IN (' . implode(',',array_fill(0,count($rows),'?')) . ') AND s.id=(SELECT MAX(s2.id) FROM school_submissions s2 JOIN school_attempts w2 ON w2.id=s2.attempt_id WHERE w2.assignment_id=w.assignment_id AND w2.student_id=w.student_id)', [$a['id'], ...array_column($rows,'user_id')])->fetchAll() as $s) {
        $submissions[(int)$s['student_id']] = $s; $ids[] = $s['attempt_id'];
    }
    $jobs = latestAttemptJobs($pdo, array_values(array_unique($ids)));
    $reviews = currentTeacherReviews($pdo,array_values(array_unique($ids)));
    $context=['rubric'=>$a['task']['rubric'],'target'=>$a['target'],'scale'=>$a['task']['definition']['gradeScale']??null];
    return ['assignment' => $a, 'rows' => array_map(fn($r) => ['student' => ['id' => (int)$r['user_id'], 'username' => $r['username'], 'displayName' => $r['display_name'], 'active' => (bool)$r['active']],
        'status' => $r['id'] === null ? 'not_started' : ($r['status'] === 'in_progress' && (int)$r['attempt_number'] > 1 ? 'reopened' : $r['status']),
        'lastSubmission' => isset($submissions[(int)$r['user_id']]) ? submissionValue($submissions[(int)$r['user_id']], attachTeacherReview(jobSummary($jobs[(int)$submissions[(int)$r['user_id']]['attempt_id']]??null,$context,(int)$submissions[(int)$r['user_id']]['revision']),$reviews[(int)$submissions[(int)$r['user_id']]['attempt_id']]??null)) : null,
        'attempt' => $r['id'] === null ? null : workSummary($r,attachTeacherReview(jobSummary($jobs[(int)$r['id']]??null,$context,(int)$r['current_revision']),$reviews[(int)$r['id']]??null))], $rows),
        'hasMore' => $more, 'nextAfter' => $more ? (int)$rows[array_key_last($rows)]['user_id'] : null, 'serverTime' => gmdate('Y-m-d\TH:i:s\Z')];
}
