export const usesDisplayLabel = (id: string) => id === 'LV02' || id === 'LV07';

export function displayLabel(id: string, input: string) {
  const text = input.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Đ/g, 'D').replace(/đ/g, 'd');
  if (id === 'LV07') return /^[A-Za-z]{2,3}$/.test(text) ? text.toUpperCase() : '';
  return /^[A-Za-z][A-Za-z '\-]{0,18}[A-Za-z]$/.test(text) ? text : '';
}

export function labelInstruction(id: string) {
  return id === 'LV07' ? 'Upiši dva ili tri inicijala. U programu ispiši prikazanu oznaku velikim slovima.'
    : 'Upiši ime od 2 do 20 znakova. U programu ispiši oznaku točno kao u pregledu.';
}
