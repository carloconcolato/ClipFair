const databaseUrl =
  process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || "";

if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
  throw new Error(
    "Die Tests benötigen TEST_DATABASE_URL oder DATABASE_URL mit einer PostgreSQL-Datenbank.",
  );
}

process.env.DATABASE_URL = databaseUrl;
