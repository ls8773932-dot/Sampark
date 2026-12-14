const fs = require("node:fs");
const schema = fs.readFileSync("supabase/schema.sql", "utf8");

// Catch common SQL function-body delimiter mistakes before deployment.
const dollarQuoteCount = (schema.match(/\$\$/g) || []).length;
if (dollarQuoteCount % 2 !== 0) {
  console.error("supabase/schema.sql has an unmatched $$ function-body delimiter.");
  process.exit(1);
}
if (/^\$;\s*$/m.test(schema)) {
  console.error("supabase/schema.sql contains an invalid lone $; terminator.");
  process.exit(1);
}
console.log("Supabase SQL dollar-quote delimiters are balanced.");
