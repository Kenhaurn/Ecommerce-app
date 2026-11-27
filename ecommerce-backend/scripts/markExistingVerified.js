require('dotenv').config();
const mongoose = require('mongoose');

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    const result = await mongoose.connection
        .collection('users')
        .updateMany({ emailVerified: { $exists: false } }, { $set: { emailVerified: true } });
    console.log('Accounts marked verified:', result.modifiedCount);
    await mongoose.disconnect();
}

run().catch(err => {
    console.error(err.message);
    process.exit(1);
});