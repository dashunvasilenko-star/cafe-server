const sql = require('msnodesqlv8');

const connectionString =
    'Driver={ODBC Driver 18 for SQL Server};' +
    'Server=localhost;' +
    'Database=CafeDB;' +
    'Trusted_Connection=Yes;' +
    'Encrypt=Yes;' +
    'TrustServerCertificate=Yes;';

async function connectDB() {
    try {
        const connection = await sql.promises.open(connectionString);
        console.log('Подключение к CafeDB успешно!');
        return connection;
    } catch (error) {
        console.error('Ошибка подключения:', error);
        throw error;
    }
}

module.exports = { sql, connectDB };