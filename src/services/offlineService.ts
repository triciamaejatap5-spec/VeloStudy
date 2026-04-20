import { openDB, IDBPDatabase } from 'idb';
import { StudyTask, LearningMaterial, CalendarEvent, ChatSession, AppSettings } from '../types';

const DB_NAME = 'velo_study_db';
const DB_VERSION = 1;

export const offlineService = {
  async getDB(): Promise<IDBPDatabase> {
    return openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('user_data')) {
          db.createObjectStore('user_data');
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
        }
      },
    });
  },

  async saveData(key: string, data: any) {
    const db = await this.getDB();
    await db.put('user_data', data, key);
  },

  async getData(key: string) {
    const db = await this.getDB();
    return db.get('user_data', key);
  },

  async addToSyncQueue(operation: string, data: any) {
    const db = await this.getDB();
    await db.add('sync_queue', {
      operation,
      data,
      timestamp: new Date().toISOString()
    });
  },

  async getSyncQueue() {
    const db = await this.getDB();
    return db.getAll('sync_queue');
  },

  async clearSyncQueue() {
    const db = await this.getDB();
    await db.clear('sync_queue');
  }
};
