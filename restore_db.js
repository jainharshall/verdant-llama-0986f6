const fs = require('fs');
const path = require('path');
const { MongoClient } = require('./node_modules/mongodb');

async function main() {
  const mongoUri = process.argv[2];
  if (!mongoUri) {
    console.error('Error: Please provide your MongoDB Atlas connection URI as an argument.');
    console.error('Example: node restore_db.js "mongodb+srv://username:password@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority"');
    process.exit(1);
  }

  const backupPath = path.join(__dirname, 'db_backup.json');
  if (!fs.existsSync(backupPath)) {
    console.error(`Error: Backup file not found at ${backupPath}`);
    process.exit(1);
  }

  const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const client = new MongoClient(mongoUri);

  try {
    console.log('Connecting to target cloud database...');
    await client.connect();
    console.log('Connected successfully!');

    const dbName = 'wardrobe_talks';
    const db = client.db(dbName);

    for (const [colName, docs] of Object.entries(backupData)) {
      if (!Array.isArray(docs) || docs.length === 0) {
        console.log(`Skipping empty collection: ${colName}`);
        continue;
      }

      console.log(`Restoring ${docs.length} documents to collection: ${colName}...`);
      
      // Convert date strings back to Date objects where appropriate
      const processedDocs = docs.map(doc => {
        const newDoc = { ...doc };
        if (newDoc._id) {
          // If native Mongo _id is a string/object, remove it to let Mongo regenerate or use it
          delete newDoc._id;
        }
        if (newDoc.createdAt) {
          newDoc.createdAt = new Date(newDoc.createdAt);
        }
        return newDoc;
      });

      // Clear existing collection to avoid duplicates
      await db.collection(colName).deleteMany({});
      
      // Insert backed up data
      const result = await db.collection(colName).insertMany(processedDocs);
      console.log(`Successfully restored ${result.insertedCount} documents to ${colName}`);
    }

    console.log('\nDatabase restore completed successfully! All data is safe.');

  } catch (err) {
    console.error('Error restoring database:', err);
  } finally {
    await client.close();
  }
}

main();
