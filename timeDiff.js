// Вариант №13: полное количество секунд между двумя значениями времени ЦЦ.ЦЦ.ЦЦ.
// В теме «Кафе»: плановое и фактическое время подачи заказа.

const TIME_PATTERN = /^(\d{2})\.(\d{2})\.(\d{2})$/;

// Ошибка проверки данных: хранит имя поля для поля details в ответе API
function validationError(field, message) {
  const err = new Error(message);
  err.field = field;
  return err;
}

// Превращает строку "ЧЧ.ММ.СС" в количество секунд с начала суток
function parseTime(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    throw validationError(fieldName, `Параметр ${fieldName} не передан`);
  }
  // Если параметр передали несколько раз, придёт массив
  if (typeof value !== 'string') {
    throw validationError(fieldName, `Параметр ${fieldName} должен быть одной строкой`);
  }

  const match = TIME_PATTERN.exec(value.trim());
  if (!match) {
    throw validationError(
      fieldName,
      `Параметр ${fieldName} должен иметь формат ЦЦ.ЦЦ.ЦЦ (например, 18.45.00)`
    );
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);

  if (hours > 23) {
    throw validationError(fieldName, `${fieldName}: часы должны быть в диапазоне 00–23`);
  }
  if (minutes > 59) {
    throw validationError(fieldName, `${fieldName}: минуты должны быть в диапазоне 00–59`);
  }
  if (seconds > 59) {
    throw validationError(fieldName, `${fieldName}: секунды должны быть в диапазоне 00–59`);
  }

  return hours * 3600 + minutes * 60 + seconds;
}

// Полное количество секунд между двумя значениями времени (по модулю)
function secondsBetween(time1, time2) {
  const first = parseTime(time1, 'plannedTime');
  const second = parseTime(time2, 'actualTime');
  return Math.abs(second - first);
}

// Подача раньше, вовремя или позже плана
function compareServe(plannedTime, actualTime) {
  const planned = parseTime(plannedTime, 'plannedTime');
  const actual = parseTime(actualTime, 'actualTime');
  if (actual > planned) return 'LATE';
  if (actual < planned) return 'EARLY';
  return 'ON_TIME';
}

module.exports = { parseTime, secondsBetween, compareServe };
