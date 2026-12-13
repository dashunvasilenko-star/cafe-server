const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');

const SERVER_URL = 'http://localhost:3000/api/v1/serve-time-diff';

async function main() {
  const rl = readline.createInterface({ input: stdin, output: stdout });

  const plannedTime = await rl.question('Плановое время подачи (ЧЧ.ММ.СС): ');
  const actualTime = await rl.question('Фактическое время подачи (ЧЧ.ММ.СС): ');
  rl.close();

  const query = new URLSearchParams({ plannedTime, actualTime });

  try {
    const response = await fetch(`${SERVER_URL}?${query}`);
    const body = await response.json();

    if (response.ok) {
      console.log(`Прошло секунд: ${body.data.seconds}`);
    } else {
      console.log(`Ошибка: ${body.error.details[0].message}`);
    }
  } catch (err) {
    console.log('Не удалось связаться с сервером. Запущен ли он (npm start)?');
  }
}

main();
