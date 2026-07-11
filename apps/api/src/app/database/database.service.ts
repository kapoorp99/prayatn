import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

type TransactionCallback<T> = (client: PoolClient) => Promise<T>;

@Injectable()
export class DatabaseService implements OnModuleInit, OnApplicationShutdown {
  private pool!: Pool;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    this.pool = new Pool({
      connectionString: this.config.get<string>('DATABASE_URL'),
      host: this.config.get<string>('POSTGRES_HOST', 'localhost'),
      port: Number(this.config.get<string>('POSTGRES_PORT', '5432')),
      database: this.config.get<string>('POSTGRES_DB', 'prayatn'),
      user: this.config.get<string>('POSTGRES_USER', 'prayatn'),
      password: this.config.get<string>('POSTGRES_PASSWORD', 'prayatn'),
      max: 10,
    });
  }

  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async transaction<T>(callback: TransactionCallback<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async healthCheck(): Promise<boolean> {
    await this.query('select 1');
    return true;
  }

  async onApplicationShutdown() {
    await this.pool?.end();
  }
}
