
require('dotenv').config();

const { Pool } = require('pg');

const pool = new Pool(
    process.env.DATABASE_URL
        ? {
            connectionString: process.env.DATABASE_URL,
            ssl: { rejectUnauthorized: false },
        }
        : {
            user: process.env.DB_USER,
            host: process.env.DB_HOST,
            database: process.env.DB_NAME,
            password: process.env.DB_PASSWORD,
            port: Number(process.env.DB_PORT) || 5432,
        }
);

async function connectDB() {
    try {
        const client = await pool.connect();

        console.log('Подключение к CafeDB успешно!');

        client.release();

        return {
            promises: {
                query: async (sql, params = []) => {
                    let index = 0;

                    let query = sql.replace(/\?/g, () => {
                        index++;
                        return `$${index}`;
                    });

                    query = query.replace(
                        /SYSDATETIMEOFFSET\(\)/gi,
                        'CURRENT_TIMESTAMP'
                    );

                    query = query.replace(
                        /'OPERATOR',\s*1,\s*0,\s*0/gi,
                        "'OPERATOR', TRUE, FALSE, FALSE"
                    );

                    query = query.replace(
                        /\bAS\s+([a-z][A-Za-z0-9_]*)/gi,
                        'AS "$1"'
                    );

                    const result = await pool.query(query, params);

                    return {
                        first: result.rows
                    };
                }
            }
        };
    } catch (error) {
        console.error('Ошибка подключения к PostgreSQL:', error);
        throw error;
    }
}

module.exports = { sql: pool, connectDB };
