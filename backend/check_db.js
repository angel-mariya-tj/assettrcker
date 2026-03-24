const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'mypsql',
  database: 'asset_db',
});

async function run() {
  try {
    const res = await pool.query("SELECT * FROM users WHERE email = 'admin@hospital.com'");
    if (res.rows.length > 0) {
        console.log('Admin found!');
        const admin = res.rows[0];
        const isMatch = await bcrypt.compare('admin123', admin.password);
        console.log('Password admin123 matches?', isMatch);
        console.log('Role:', admin.role);
    } else {
        console.log('Admin NOT found.');
    }
  } catch(e) {
    console.error(e);
  } finally {
    pool.end();
  }
}

run();
