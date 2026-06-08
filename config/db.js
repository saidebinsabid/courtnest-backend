const { MongoClient, ServerApiVersion } = require("mongodb");

const uri = `mongodb://${process.env.DB_USER}:${process.env.DB_PASS}@ac-8majy7x-shard-00-00.z95nrcs.mongodb.net:27017,ac-8majy7x-shard-00-01.z95nrcs.mongodb.net:27017,ac-8majy7x-shard-00-02.z95nrcs.mongodb.net:27017/?ssl=true&replicaSet=atlas-xt6l7r-shard-0&authSource=admin&retryWrites=true&w=majority&appName=Cluster0`;

const options = {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
};

let client;
let dbInstance;

async function connectDB() {
  if (!client) {
    client = new MongoClient(uri, options);
    await client.connect();
    console.log("Connected successfully to MongoDB");
    dbInstance = client.db("courtNestDB");
  }
  return dbInstance;
}

function getDB() {
  if (!dbInstance) {
    throw new Error("Database not initialized. Call connectDB first.");
  }
  return dbInstance;
}

module.exports = {
  connectDB,
  getDB,
};
