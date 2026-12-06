export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function getCurrentYearMonth(): string {
  return getTodayIsoDate().slice(0, 7);
}