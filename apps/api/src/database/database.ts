import { Injectable, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import mongoose from "mongoose";
@Injectable()
export class Database {
  readonly connection = mongoose.createConnection();
  private pending?: Promise<void>;
  private closed = false;
  constructor(private config: ConfigService) {}
  async ping() {
    if (this.closed) return false;
    try {
      if (!this.connection.readyState && !this.pending) {
        this.pending = this.connection
          .openUri(this.config.getOrThrow<string>("MONGODB_URI"), {
            dbName: this.config.getOrThrow("DB_NAME"),
            authSource: "admin",
            tls: true,
            autoCreate: false,
            autoIndex: false,
            serverSelectionTimeoutMS: 3000,
            connectTimeoutMS: 3000,
            waitQueueTimeoutMS: 3000,
            socketTimeoutMS: 3000,
          })
          .then(() => {})
          .finally(() => {
            this.pending = undefined;
          });
      }
      await this.pending;
      const db = this.connection.db;
      return (
        !!db &&
        db.databaseName === this.config.get("DB_NAME") &&
        (await db.command({ ping: 1 }, { timeoutMS: 3000 })).ok === 1
      );
    } catch {
      return false;
    }
  }
  async onModuleDestroy() {
    this.closed = true;
    await this.pending?.catch(() => {});
    await this.connection.close();
  }
}
@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
