const mongoose = require('mongoose');

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

const connectDB = async (mongoURI) => {
  if (!mongoURI) {
    throw new Error('MONGO_URI is required to connect to MongoDB.');
  }

  const conn = await mongoose.connect(mongoURI, {
    serverSelectionTimeoutMS: 5000
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
  }

  return conn;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

const getDbStatus = () => {
  const state = mongoose.connection.readyState;
  return {
    state: READY_STATES[state] || 'unknown',
    isConnected: state === 1
  };
};

module.exports = {
  connectDB,
  disconnectDB,
  getDbStatus
};
