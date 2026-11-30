import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { schoolFixture } from './school-http-fixture.mjs';
import { fresh } from '../src/grade4/drafts.ts';
import { byId } from '../src/grade4/catalog.ts';
import { documentOf } from '../src/grade4/school.ts';
import { report } from '../src/grade4/report.ts';

test(
  'distinct fourth-year assignments, saved work, Word, immutable path and teacher review',
  { timeout: 120000 },
  async (t) => {
    const f = await schoolFixture(t),
      teacher = await f.make('g4.teacher', 'teacher'),
      student = await f.make('g4.student');
    const ok = async (p, status = 200) => {
      const r = await p;
      assert.equal(r.status, status, r.text);
      return r.json;
    };
    const c = (
      await ok(teacher.client.call('create-class', { name: '4. razred', schoolYear: '2028/2029' }), 201)
    ).class;
    const csv = 'username;displayName\n' + student.user.username + ';' + student.user.displayName;
    const preview = await ok(teacher.client.call('preview-students', { classId: c.id, csv }));
    await ok(
      teacher.client.call('import-students', {
        classId: c.id,
        csv,
        previewToken: preview.previewToken,
        linkExisting: true,
      }),
    );
    const attempts = [];
    for (const [path, id] of [
      ['iot2', 'I14'],
      ['iot2', 'Z1'],
      ['us2', 'Z1'],
    ]) {
      const task = (await ok(teacher.client.call('publish-task', { taskKey: path + '/' + id }), 201)).task;
      const a = (
        await ok(
          teacher.client.call('create-assignment', {
            taskVersionId: task.id,
            classId: c.id,
            target: 'postaja4',
          }),
          201,
        )
      ).assignment;
      const work = await ok(student.client.call('begin-attempt', { assignmentId: a.id }));
      const d = fresh(path, id);
      d.note = 'Trag ' + path + ' ' + id;
      const payload = {
        attemptId: work.attempt.id,
        expectedRevision: work.snapshot.revision,
        requestKey: randomUUID(),
        project: documentOf(d, work.snapshot.project.id),
      };
      const mixed = structuredClone(payload);
      mixed.project.work.path = path === 'iot2' ? 'us2' : 'iot2';
      await ok(student.client.call('save-work', mixed), 422);
      const saved = (await ok(student.client.call('save-work', payload))).saved;
      assert.equal((await ok(student.client.call('save-work', payload))).saved.revision, saved.revision);
      const word = {
        name: id + '-zapisnik.docx',
        base64: Buffer.from(report(d, byId.get(id))).toString('base64'),
      };
      const finished = await ok(
        student.client.call('finish-attempt', {
          attemptId: work.attempt.id,
          expectedRevision: saved.revision,
          requestKey: randomUUID(),
          word,
        }),
      );
      assert.equal(finished.attempt.status, 'locked');
      const seen = await ok(teacher.client.call('attempt&id=' + work.attempt.id));
      assert.equal(seen.snapshot.project.work.note, d.note);
      assert.equal(seen.submission.word.name, word.name);
      attempts.push(work.attempt.id);
    }
    if (process.env.LAB_BROWSER_EXECUTABLE) {
      const { createRequire } = await import('node:module');
      const req = createRequire(import.meta.url);
      const { chromium } = req('../prototypes/avr-offline/ci/node_modules/playwright');
      const { expect } = req('../prototypes/avr-offline/ci/node_modules/playwright/test');
      const browser = await chromium.launch({ executablePath: process.env.LAB_BROWSER_EXECUTABLE });
      t.after(() => browser.close());
      const context = await browser.newContext(),
        page = await context.newPage(),
        client = context.request;
      const session = await (await client.get(f.origin + '/api/index.php?action=session')).json();
      const login = await client.post(f.origin + '/api/index.php?action=login', {
        headers: { Origin: f.origin, 'X-CSRF-Token': session.csrfToken },
        data: { username: student.user.username, password: f.password },
      });
      assert.equal(login.status(), 200, await login.text());
      const task = (await ok(teacher.client.call('publish-task', { taskKey: 'us2/U2' }), 201)).task;
      const a = (
        await ok(
          teacher.client.call('create-assignment', {
            taskVersionId: task.id,
            classId: c.id,
            target: 'postaja4',
          }),
          201,
        )
      ).assignment;
      await page.goto(f.origin + '/?schoolAssignment=' + a.id + '&putanja=us2&vjezba=U2');
      await page.getByRole('button', { name: 'Provjeri zadani niz' }).click();
      await expect(page.getByText(/3 od 3 provjera/)).toBeVisible();
      await page
        .getByLabel('Predviđanje, opažanja i zaključak')
        .fill('Razmak prihvaćenih bridova je 350 ms.');
      await page.getByRole('button', { name: 'Spremi školsku reviziju' }).click();
      await expect(page.getByText(/Otvoreni pokušaj · revizija 2/)).toBeVisible();
      await page
        .getByLabel('Popunjeni Word zapisnik')
        .setInputFiles({
          name: 'U2.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          buffer: Buffer.from(report(fresh('us2', 'U2'), byId.get('U2'))),
        });
      await page.getByRole('button', { name: 'Predaj i zaključaj reviziju' }).click();
      await expect(page.getByText(/Zaključana predaja · revizija/)).toBeVisible();
      await page.reload();
      await expect(page.getByLabel('Predviđanje, opažanja i zaključak')).toBeDisabled();
      await expect(page.getByLabel('Predviđanje, opažanja i zaključak')).toHaveValue(
        'Razmak prihvaćenih bridova je 350 ms.',
      );
    }
    assert.equal(new Set(attempts).size, 3);
  },
);
