declare module 'better-sqlite3' {
  interface Statement {
    reader: boolean
    all: (...params: unknown[]) => unknown[]
    run: (...params: unknown[]) => { changes: number }
  }

  interface Database {
    prepare: (sql: string) => Statement
    close: () => void
  }

  interface DatabaseConstructor {
    new (
      path: string,
      options?: { readonly?: boolean; fileMustExist?: boolean }
    ): Database
  }

  const Database: DatabaseConstructor
  export default Database
}
