import type { DbContext } from "./types";

export function getDbModule(ctx: DbContext): string {
  return [
    "from collections.abc import Generator",
    "import os",
    "from sqlalchemy import create_engine",
    "from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker",
    "",
    `DATABASE_URL = os.getenv("DATABASE_URL", "${ctx.databaseUrl}")`,
    "",
    'connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}',
    "engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)",
    "SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, class_=Session)",
    "",
    "class Base(DeclarativeBase):",
    "    pass",
    "",
    "def init_db() -> None:",
    "    Base.metadata.create_all(bind=engine)",
    "",
    "def close_db() -> None:",
    "    engine.dispose()",
    "",
    "def get_db() -> Generator[Session, None, None]:",
    "    db = SessionLocal()",
    "    try:",
    "        yield db",
    "    finally:",
    "        db.close()",
    "",
  ].join("\n");
}
