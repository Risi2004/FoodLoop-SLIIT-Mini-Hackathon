/**
 * Create a FoodLoop admin account, or set a new password on an existing one.
 * Admins can't sign up through the app, so this is the only way to make one.
 *
 *   node scripts/createAdmin.js admin@example.com
 *
 * It uses MONGODB_URI from backend/.env, shows which database that is, and
 * asks before writing. The password is typed at the prompt so it stays out
 * of your shell history.
 */
require('dotenv').config();
const readline = require('readline');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const { USER_ROLES, ACCOUNT_STATUS } = require('../src/config/constants');

// One prompt for the whole run; while `muted`, typed characters aren't echoed
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
let muted = false;
rl._writeToOutput = (text) => {
  if (!muted) rl.output.write(text);
};

// Lines are queued, so nothing typed or pasted ahead of a prompt is lost
const lines = rl[Symbol.asyncIterator]();

async function ask(question, { hidden = false } = {}) {
  rl.output.write(question);
  muted = hidden;
  const { value = '' } = await lines.next();
  muted = false;
  if (hidden) rl.output.write('\n');
  return value.trim();
}

function databaseLabel(uri) {
  try {
    const url = new URL(uri);
    return `${url.host}${url.pathname}`; // never the username or password
  } catch {
    return '(unreadable connection string)';
  }
}

async function main() {
  const email = String(process.argv[2] || '').toLowerCase().trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    console.error('Usage: node scripts/createAdmin.js admin@example.com');
    process.exitCode = 1;
    return;
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set in backend/.env.');
    process.exitCode = 1;
    return;
  }

  console.log(`Database: ${databaseLabel(uri)}`);
  const go = await ask(`Create or update the admin ${email} in this database? (yes/no) `);
  if (go.toLowerCase() !== 'yes') {
    console.log('Nothing changed.');
    return;
  }

  const password = await ask('Password (at least 8 characters): ', { hidden: true });
  if (password.length < 8) {
    console.error('That password is too short. Nothing changed.');
    process.exitCode = 1;
    return;
  }
  const again = await ask('Type it again: ', { hidden: true });
  if (again !== password) {
    console.error('The passwords don’t match. Nothing changed.');
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(uri);
  try {
    const existing = await User.findOne({ email });
    if (existing && existing.role !== USER_ROLES.ADMIN) {
      console.error(`${email} already belongs to a ${existing.role.toLowerCase()} account. Use another email.`);
      process.exitCode = 1;
      return;
    }

    if (existing) {
      existing.password = password; // hashed by the model on save
      existing.status = ACCOUNT_STATUS.VERIFIED;
      await existing.save();
      console.log(`Updated the password for admin ${email}.`);
    } else {
      await User.create({ role: USER_ROLES.ADMIN, email, password, status: ACCOUNT_STATUS.VERIFIED });
      console.log(`Created admin ${email}. Sign in at /login and open /admin.`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
