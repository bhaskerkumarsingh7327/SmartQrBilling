import "dotenv/config";
import mongoose from "mongoose";
import * as models from "../src/models/index.js";

await mongoose.connect(process.env.MONGODB_URI);

let problems = 0;
const list = Object.values(models);
console.log(`Models loaded: ${list.length}\n`);

for (const Model of list) {
  await Model.init(); // creates the collection and builds all indexes

  const actual = await Model.collection.indexes();
  const expected = Model.schema.indexes().length + 1; // +1 for the default _id index
  const docs = await Model.countDocuments();

  const indexOk = actual.length === expected;
  const dataOk = docs === 0;
  if (!indexOk || !dataOk) problems++;

  console.log(
    `${indexOk ? "OK " : "BAD"} ${Model.collection.name.padEnd(24)}` +
      `indexes: ${actual.length}/${expected}  documents: ${docs}${dataOk ? "" : "  <- leftover data?"}`
  );
}

console.log(problems === 0 ? "\nAll models verified." : `\n${problems} model(s) need attention.`);

await mongoose.disconnect();