const mongoose = require('mongoose');
mongoose.set('strictQuery', true);

const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/votacion';

async function conectar() {
    return mongoose.connect(URI, { serverSelectionTimeoutMS: 20000 });
}

module.exports = { mongoose, URI, conectar };
