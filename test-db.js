const { connectDB } = require('./db');

async function testConnection() {
    let connection;

    try {
        connection = await connectDB();

        const result = await connection.promises.query(
            'SELECT DB_NAME() AS databaseName'
        );

        console.log('Проверка успешна!');
        console.log('Название базы данных:', result.first[0].databaseName);

    } catch (error) {
        console.log('Ошибка проверки:', error.message);
    } finally {
        if (connection) {
            await connection.promises.close();
        }
    }
}

testConnection();