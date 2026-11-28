import type { MqttId } from './mqttLab';

export type Unit2Step = number | 'povratak' | 'osvjezavanje' | 'temperatura';

interface NetworkSection {
  title: string;
  action: string;
  step: Unit2Step;
  criteria: string[];
}

// Published rubrics number the first three technical criteria separately from the rest.
export const networkCriterionId = (index: number) =>
  index < 3 ? 'pocetni.' + (index + 1) : 'izmjena.' + (index - 2);

function section(title: string, action: string, step: Unit2Step, first: number, last: number): NetworkSection {
  return { title, action, step, criteria: Array.from({length: last - first + 1}, (_, i) => networkCriterionId(first - 1 + i)) };
}

const httpComparison = section('HTTP', 'Vrati se na HTTP pokus', 1, 1, 5);
export const mqttSections: Record<MqttId, [NetworkSection, NetworkSection]> = {
  'V2.3': [httpComparison, section('MQTT', 'Vrati se na MQTT pokus', 2, 6, 8)],
  'V2.S': [
    section('Uzorak i ponovljena naredba', 'Vrati se na uzorak i ponovljenu naredbu', 1, 1, 4),
    section('Istek i obnova nadzora', 'Vrati se na istek i obnovu nadzora', 2, 5, 8),
  ],
  'V2.4': [
    section('Uzorak i naredbe', 'Vrati se na uzorak i naredbe', 1, 1, 4),
    section('Odbijanje i obnova nadzora', 'Vrati se na odbijanje i obnovu nadzora', 2, 5, 8),
  ],
  'V2.5': [
    section('Pragovi alarma', 'Vrati se na pragove alarma', 1, 1, 6),
    section('Kvar i oporavak senzora', 'Vrati se na kvar i oporavak senzora', 2, 7, 8),
  ],
  'V2.6': [
    section('Uzorci i naredbe', 'Vrati se na uzorke i naredbe', 1, 1, 5),
    section('Alarm i obnova nadzora', 'Vrati se na alarm i obnovu nadzora', 2, 6, 8),
  ],
};

const published: Partial<Record<string, readonly NetworkSection[]>> = {
  'iot/V2.1@2': [
    section('Usporedba uzoraka', 'Vrati se na usporedbu uzoraka', 1, 1, 3),
    section('Naredbe i potvrde', 'Vrati se na naredbe i potvrde', 2, 4, 8),
  ],
  'iot/V2.2@2': [
    section('Početnih 2000 ms', 'Vrati se na početnih 2000 ms', 1, 1, 3),
    section('Izmjena na 3000 ms', 'Vrati se na seriju od 3000 ms', 2, 4, 5),
    section('Povratak na 2000 ms', 'Vrati se na povratnih 2000 ms', 'povratak', 6, 6),
    section('Osvježavanje', 'Vrati se na osvježavanje stranice', 'osvjezavanje', 7, 7),
    section('Temperaturni pragovi', 'Vrati se na temperaturne pragove', 'temperatura', 8, 8),
  ],
  'iot/V2.3@2': [httpComparison, section('Lokalni MQTT model', 'Vrati se na lokalni MQTT model', 2, 6, 6)],
  'iot/V2.3@3': mqttSections['V2.3'],
  'iot/V2.S@2': mqttSections['V2.S'],
  'us/V2.S@2': mqttSections['V2.S'],
  'iot/V2.4@2': mqttSections['V2.4'],
  'iot/V2.5@2': mqttSections['V2.5'],
  'iot/V2.6@2': mqttSections['V2.6'],
};

export function unit2Sections(taskKey: string, version: number) {
  return published[taskKey + '@' + version];
}
