const { connectDB } = require('./db');

async function testConnection() {
    try {
        const connection = await connectDB();

        const result = await connection.promises.query(
            'SELECT current_database() AS "databaseName"'
        );

        console.log('Проверка успешна!');
        console.log('Название базы данных:', result.first[0].databaseName);

    } catch (error) {
        console.log('Ошибка проверки:', error.message);
    }
}

testConnection();