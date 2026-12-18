const sql = require('msnodesqlv8');

const connectionString =
    'Driver={ODBC Driver 18 for SQL Server};' +
    'Server=localhost;' +
    'Database=CafeDB;' +
    'Trusted_Connection=Yes;' +
    'Encrypt=Yes;' +
    'TrustServerCertificate=Yes;';

async function testConnection() {
    try {
        const connection = await sql.promises.open(connectionString);

        console.log('Подключение успешно!');

        const result = await connection.promises.query(
            'SELECT DB_NAME() AS databaseName'
        );

        console.log('База данных:', result.first[0].databaseName);

        await connection.promises.close();
    } catch (error) {
        console.log('Ошибка:', error);
    }
}

testConnection();