// Tagged SQL adapter for embedded PostgreSQL in Vite preview and tests only.
export function adapter(db) {
  const sql = (segments, ...values) => {
    const text = segments.reduce((s, t, i) => s + (i ? "$" + i : "") + t, "");
    return {
      text,
      values,
      then(ok, fail) {
        return db
          .query(text, values)
          .then((r) => r.rows)
          .then(ok, fail);
      },
    };
  };
  sql.transaction = (queries) =>
    db.transaction(async (tx) => {
      const out = [];
      for (const q of queries)
        out.push((await tx.query(q.text, q.values)).rows);
      return out;
    });
  return sql;
}
