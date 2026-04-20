import { supabase } from '../supabaseClient';
import { StudyTask, LearningMaterial, CalendarEvent, ChatSession, AppSettings, VoiceNote } from '../types';
import { offlineService } from './offlineService';

export const supabaseService = {
  // --- Profile Management ---
  async updateProfile(userId: string, data: any) {
    if (navigator.onLine) {
      const { error } = await supabase
        .from('profiles')
        .upsert({ id: userId, ...data, updated_at: new Date().toISOString() });
      if (error) console.error('Error updating profile:', error);
    }
  },

  async initializeUser(userId: string, email: string, name: string) {
    if (navigator.onLine) {
      // Create profile if doesn't exist
      await supabase.from('profiles').upsert({
        id: userId,
        email,
        full_name: name,
        pro_status: 'free',
        credits: 0
      }, { onConflict: 'id' });

      // Create default settings if doesn't exist
      await supabase.from('user_settings').upsert({
        user_id: userId,
        settings: {
          theme: 'dark',
          offlineMode: true,
          notifications: {
            studyNudges: true,
            reminderTime: '08:30',
            days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
          }
        }
      }, { onConflict: 'user_id' });
    }
  },

  // --- CRUD Operations using structured tables ---
  
  async saveTasks(userId: string, tasks: StudyTask[]) {
    await offlineService.saveData(`tasks_${userId}`, tasks);

    if (navigator.onLine) {
      // Map logic for SQL (ensure ISO strings for dates)
      const tasksToSync = tasks.map(t => ({
        id: t.id,
        user_id: userId,
        title: t.title,
        subject: t.subject,
        deadline: new Date(t.deadline).toISOString(),
        duration_minutes: t.durationMinutes,
        type: t.type,
        completed: t.completed
      }));

      const { error } = await supabase
        .from('study_tasks')
        .upsert(tasksToSync);
      
      if (error) console.error('Error saving tasks:', error);
    } else {
      await offlineService.addToSyncQueue('saveTasks', { userId, tasks });
    }
  },

  async saveMaterials(userId: string, materials: LearningMaterial[]) {
    await offlineService.saveData(`materials_${userId}`, materials);

    if (navigator.onLine) {
      const materialsToSync = materials.map(m => ({
        id: m.id,
        user_id: userId,
        name: m.name,
        type: m.type,
        url: m.storagePath || m.url,
        processed: m.processed,
        upload_date: new Date(m.uploadDate).toISOString(),
        synthesis_shared: m.synthesisShared,
        original_contributor_id: m.originalContributorId
      }));

      const { error } = await supabase
        .from('learning_materials')
        .upsert(materialsToSync);
      if (error) console.error('Error saving materials:', error);
    } else {
      await offlineService.addToSyncQueue('saveMaterials', { userId, materials });
    }
  },

  async saveCalendar(userId: string, events: CalendarEvent[]) {
    await offlineService.saveData(`calendar_${userId}`, events);

    if (navigator.onLine) {
      const eventsToSync = events.map(e => ({
        id: e.id,
        user_id: userId,
        title: e.title,
        date_time: new Date(e.dateTime).toISOString(),
        type: e.type,
        subject: e.subject,
        description: e.description
      }));

      const { error } = await supabase
        .from('calendar_events')
        .upsert(eventsToSync);
      if (error) console.error('Error saving calendar:', error);
    } else {
      await offlineService.addToSyncQueue('saveCalendar', { userId, events });
    }
  },

  async saveSettings(userId: string, settings: AppSettings) {
    await offlineService.saveData(`settings_${userId}`, settings);

    if (navigator.onLine) {
      const { error } = await supabase
        .from('user_settings')
        .upsert({ 
          user_id: userId, 
          settings,
          updated_at: new Date().toISOString()
        });
      if (error) console.error('Error saving settings:', error);
    } else {
      await offlineService.addToSyncQueue('saveSettings', { userId, settings });
    }
  },

  async saveChatSessions(userId: string, sessions: ChatSession[]) {
    await offlineService.saveData(`chat_sessions_${userId}`, sessions);

    if (navigator.onLine) {
      const sessionsToSync = sessions.map(s => ({
        id: s.id,
        user_id: userId,
        material_id: s.materialId,
        material_name: s.materialName,
        messages: s.messages,
        last_updated: new Date(s.lastUpdated).toISOString()
      }));

      const { error } = await supabase
        .from('chat_sessions')
        .upsert(sessionsToSync);
      if (error) console.error('Error saving chat sessions:', error);
    } else {
      await offlineService.addToSyncQueue('saveChatSessions', { userId, sessions });
    }
  },

  async saveVoiceNotes(userId: string, voiceNotes: VoiceNote[]) {
    await offlineService.saveData(`voice_notes_${userId}`, voiceNotes);

    if (navigator.onLine) {
      const notesToSync = voiceNotes.map(vn => ({
        id: vn.id,
        user_id: userId,
        title: vn.title,
        url: vn.storagePath || vn.url, // Stores the path in DB
        duration: vn.duration,
        created_at: new Date(vn.createdAt).toISOString()
      }));

      const { error } = await supabase
        .from('voice_notes')
        .upsert(notesToSync);
      if (error) console.error('Error saving voice notes:', error);
    } else {
      await offlineService.addToSyncQueue('saveVoiceNotes', { userId, voiceNotes });
    }
  },

  // --- Storage Operations (Bucket: app-files) ---

  async uploadFile(userId: string, feature: string, itemId: string, file: File | Blob) {
    let extension = 'bin';
    if (file instanceof File) {
      extension = file.name.split('.').pop() || 'bin';
    } else if (file.type) {
      extension = file.type.split('/').pop() || 'bin';
    }
    
    const uuid = crypto.randomUUID();
    const filePath = `${userId}/${feature}/${itemId}/${uuid}.${extension}`;
    
    const { error } = await supabase.storage
      .from('app-files')
      .upload(filePath, file);

    if (error) throw error;
    
    return filePath;
  },

  async getSignedUrl(path: string) {
    if (!path) return null;
    if (path.startsWith('blob:') || path.startsWith('http')) return path;
    
    const { data, error } = await supabase.storage
      .from('app-files')
      .createSignedUrl(path, 3600); // 1 hour
    
    if (error) {
      console.error('Error creating signed URL:', error);
      return null;
    }
    return data.signedUrl;
  },

  async deleteFile(path: string) {
    if (!path || path.startsWith('blob:') || path.startsWith('http')) return;
    const { error } = await supabase.storage
      .from('app-files')
      .remove([path]);
    if (error) console.error('Error deleting file from storage:', error);
  },

  async getUserData(userId: string) {
    if (navigator.onLine) {
      try {
        // Fetch everything in parallel
        const [
          tasksRes, 
          materialsRes, 
          eventsRes, 
          settingsRes, 
          chatRes, 
          voiceRes,
          profileRes
        ] = await Promise.all([
          supabase.from('study_tasks').select('*').eq('user_id', userId),
          supabase.from('learning_materials').select('*').eq('user_id', userId),
          supabase.from('calendar_events').select('*').eq('user_id', userId),
          supabase.from('user_settings').select('*').eq('user_id', userId).single(),
          supabase.from('chat_sessions').select('*').eq('user_id', userId),
          supabase.from('voice_notes').select('*').eq('user_id', userId),
          supabase.from('profiles').select('*').eq('id', userId).single()
        ]);

        const dbData: any = {};

        // Helper to resolve URLs
        const resolve = async (data: any[], urlKey: string) => {
          if (!data) return [];
          return Promise.all(data.map(async (item) => {
            const signedUrl = await this.getSignedUrl(item[urlKey]);
            return { ...item, [urlKey]: signedUrl || item[urlKey] };
          }));
        };

        if (tasksRes.data) {
          const tasks = tasksRes.data.map(t => ({
            id: t.id,
            title: t.title,
            subject: t.subject,
            deadline: new Date(t.deadline),
            durationMinutes: t.duration_minutes,
            type: t.type,
            completed: t.completed
          }));
          dbData.tasks = JSON.stringify(tasks);
          await offlineService.saveData(`tasks_${userId}`, tasks);
        }

        if (materialsRes.data) {
          const resolvedMaterials = await resolve(materialsRes.data, 'url');
          const materials = resolvedMaterials.map((m, index) => ({
            id: m.id,
            name: m.name,
            type: m.type,
            url: m.url, // Signed URL for UI
            storagePath: (materialsRes.data as any[])[index].url, // Path from DB
            processed: m.processed,
            uploadDate: new Date(m.upload_date),
            synthesisShared: m.synthesis_shared,
            originalContributorId: m.original_contributor_id
          }));
          dbData.materials = JSON.stringify(materials);
          await offlineService.saveData(`materials_${userId}`, materials);
        }

        if (eventsRes.data) {
          const events = eventsRes.data.map(e => ({
            id: e.id,
            title: e.title,
            dateTime: new Date(e.date_time),
            type: e.type,
            subject: e.subject,
            description: e.description
          }));
          dbData.calendar_events = JSON.stringify(events);
          await offlineService.saveData(`calendar_${userId}`, events);
        }

        if (settingsRes.data) {
          dbData.settings = JSON.stringify(settingsRes.data.settings);
          await offlineService.saveData(`settings_${userId}`, settingsRes.data.settings);
        }

        if (chatRes.data) {
          const sessions = chatRes.data.map(s => ({
            id: s.id,
            materialId: s.material_id,
            materialName: s.material_name,
            messages: s.messages,
            lastUpdated: new Date(s.last_updated)
          }));
          dbData.chat_sessions = JSON.stringify(sessions);
          await offlineService.saveData(`chat_sessions_${userId}`, sessions);
        }

        if (voiceRes.data) {
          const resolvedNotes = await resolve(voiceRes.data, 'url');
          const notes = resolvedNotes.map((vn, index) => ({
            id: vn.id,
            title: vn.title,
            url: vn.url, // Signed URL for UI
            storagePath: (voiceRes.data as any[])[index].url, // Path from DB
            duration: vn.duration,
            createdAt: new Date(vn.created_at)
          }));
          dbData.voice_notes = JSON.stringify(notes);
          await offlineService.saveData(`voice_notes_${userId}`, notes);
        }
        
        if (profileRes.data) {
          const profile = profileRes.data;
          const avatarUrl = await this.getSignedUrl(profile.avatar_url);
          dbData.profile = { 
            ...profile, 
            avatar_url: avatarUrl,
            storagePath: profile.avatar_url // Original path from DB
          };
        }

        return dbData;
      } catch (err) {
        console.error('Error fetching structured data:', err);
      }
    }

    // Fallback to local
    const tasks = await offlineService.getData(`tasks_${userId}`);
    const materials = await offlineService.getData(`materials_${userId}`);
    const calendar_events = await offlineService.getData(`calendar_${userId}`);
    const settings = await offlineService.getData(`settings_${userId}`);
    const chat_sessions = await offlineService.getData(`chat_sessions_${userId}`);
    const voice_notes = await offlineService.getData(`voice_notes_${userId}`);

    return {
      tasks: tasks ? JSON.stringify(tasks) : null,
      materials: materials ? JSON.stringify(materials) : null,
      calendar_events: calendar_events ? JSON.stringify(calendar_events) : null,
      settings: settings ? JSON.stringify(settings) : null,
      chat_sessions: chat_sessions ? JSON.stringify(chat_sessions) : null,
      voice_notes: voice_notes ? JSON.stringify(voice_notes) : null
    };
  },

  async syncOfflineData() {
    if (!navigator.onLine) return;

    const queue = await offlineService.getSyncQueue();
    if (queue.length === 0) return;

    console.log(`Syncing ${queue.length} offline operations...`);

    for (const item of queue) {
      const { operation, data } = item;
      try {
        switch (operation) {
          case 'saveTasks':
            await this.saveTasks(data.userId, data.tasks);
            break;
          case 'saveMaterials':
            await this.saveMaterials(data.userId, data.materials);
            break;
          case 'saveCalendar':
            await this.saveCalendar(data.userId, data.events);
            break;
          case 'saveSettings':
            await this.saveSettings(data.userId, data.settings);
            break;
          case 'saveChatSessions':
            await this.saveChatSessions(data.userId, data.sessions);
            break;
          case 'saveVoiceNotes':
            await this.saveVoiceNotes(data.userId, data.voiceNotes);
            break;
        }
      } catch (error) {
        console.error(`Error syncing operation ${operation}:`, error);
      }
    }

    await offlineService.clearSyncQueue();
  }
};
