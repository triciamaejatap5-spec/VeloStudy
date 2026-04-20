import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Bookmark, 
  ChevronLeft,
  Volume2,
  Mic,
  StopCircle,
  Trash2,
  Clock
} from 'lucide-react';
import { geminiService } from '../services/geminiService';
import { supabaseService } from '../services/supabaseService';
import { supabase } from '../supabaseClient';
import { StudyTask, VoiceNote } from '../types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AudioPlayerProps {
  playlist: StudyTask[];
  voiceNotes: VoiceNote[];
  onAddVoiceNote: (vn: VoiceNote) => void;
  onDeleteVoiceNote: (id: string) => void;
  onBack: () => void;
  isPro: boolean;
}

export default function AudioPlayer({ 
  playlist, 
  voiceNotes, 
  onAddVoiceNote, 
  onDeleteVoiceNote, 
  onBack,
  isPro 
}: AudioPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(80);
  const [showVolume, setShowVolume] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [activeVoiceNoteId, setActiveVoiceNoteId] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const currentTrack = playlist[currentIndex] || {
    title: "No Audio Selected",
    subject: "N/A"
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startRecording = async () => {
    if (!isPro && voiceNotes.length >= 3) {
      alert("Free tier limit reached (3 voice notes). Upgrade to Premium for unlimited recordings!");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        
        setIsGenerating(true);
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) throw new Error("Not authenticated");

          const noteId = crypto.randomUUID();
          
          // 1. Upload to Storage (app-files bucket)
          const filePath = await supabaseService.uploadFile(
            user.id,
            'voice-notes',
            noteId,
            blob
          );

          // 2. Resolve to signed URL for immediate playback
          const signedUrl = await supabaseService.getSignedUrl(filePath);
          
          const newNote: VoiceNote = {
            id: noteId,
            title: `Voice Note ${voiceNotes.length + 1}`,
            url: signedUrl || URL.createObjectURL(blob), // Fallback to blob if signed URL fails
            storagePath: filePath,
            duration: recordingTime,
            createdAt: new Date()
          };
          
          onAddVoiceNote(newNote);
        } catch (error) {
          console.error("Failed to save voice note:", error);
          alert("Failed to save voice note.");
        } finally {
          setIsGenerating(false);
          setRecordingTime(0);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error("Microphone access denied:", error);
      alert("Microphone access is required to record voice notes.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      
      // Stop all tracks in the stream
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const playVoiceNote = (note: VoiceNote) => {
    if (activeVoiceNoteId === note.id) {
      if (isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      } else {
        audioRef.current?.play();
        setIsPlaying(true);
      }
    } else {
      setActiveVoiceNoteId(note.id);
      setAudioUrl(note.url);
      setIsPlaying(true);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const summary = `This is a summary for ${currentTrack.title} in ${currentTrack.subject}. Quantum mechanics is a fundamental theory in physics that provides a description of the physical properties of nature at the scale of atoms and subatomic particles.`;
      const base64 = await geminiService.generateAudioLesson(summary);
      if (base64) {
        const url = `data:audio/mp3;base64,${base64}`;
        setAudioUrl(url);
        setActiveVoiceNoteId(null);
      }
    } catch (error) {
      console.error("Failed to generate audio:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNext = () => {
    if (playlist.length === 0) return;
    setCurrentIndex(prev => (prev + 1) % playlist.length);
    setAudioUrl(null);
    setIsPlaying(false);
    setActiveVoiceNoteId(null);
  };

  const handlePrev = () => {
    if (playlist.length === 0) return;
    setCurrentIndex(prev => (prev - 1 + playlist.length) % playlist.length);
    setAudioUrl(null);
    setIsPlaying(false);
    setActiveVoiceNoteId(null);
  };

  useEffect(() => {
    if (audioUrl && audioRef.current) {
      audioRef.current.play();
      setIsPlaying(true);
    }
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume / 100;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const current = audioRef.current.currentTime;
      const duration = audioRef.current.duration;
      if (duration) {
        setProgress((current / duration) * 100);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    setProgress(val);
    if (audioRef.current) {
      audioRef.current.currentTime = (val / 100) * audioRef.current.duration;
    }
  };

  return (
    <div className="h-full flex flex-col overflow-y-auto pb-24 scrollbar-hide">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-white/60 mb-8 active:scale-95 transition-transform"
      >
        <ChevronLeft className="w-6 h-6" />
        <span className="font-bold uppercase text-xs tracking-widest">Back to Plan</span>
      </button>

      <div className="flex flex-col items-center justify-center space-y-12 mb-12">
        {/* Visualizer Placeholder */}
        <div className="w-full h-32 flex items-center justify-center gap-1">
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              animate={{ 
                height: isPlaying ? [10, 40, 20, 50, 10] : 10 
              }}
              transition={{ 
                repeat: Infinity, 
                duration: 1 + Math.random(),
                ease: "easeInOut"
              }}
              className="w-1.5 bg-velo-accent rounded-full opacity-60"
            />
          ))}
        </div>

        <div className="text-center space-y-2">
          <h2 className="text-2xl font-display font-bold">
            {activeVoiceNoteId 
              ? voiceNotes.find(vn => vn.id === activeVoiceNoteId)?.title 
              : currentTrack.title}
          </h2>
          <p className="text-velo-accent font-bold tracking-widest uppercase text-[10px]">
            {activeVoiceNoteId ? 'Voice Note' : `${currentTrack.subject} • Lesson ${currentIndex + 1}`}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="w-full space-y-2 px-2">
          <div className="relative h-2 w-full bg-white/10 rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-velo-accent"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
            />
            <input 
              type="range"
              min="0"
              max="100"
              value={progress}
              onChange={handleSeek}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
          </div>
          <div className="flex justify-between text-[8px] font-bold text-white/40 uppercase tracking-widest">
            <span>{audioRef.current ? formatTime(Math.floor(audioRef.current.currentTime)) : '00:00'}</span>
            <span>{audioRef.current && !isNaN(audioRef.current.duration) ? formatTime(Math.floor(audioRef.current.duration)) : '00:00'}</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between w-full px-4 relative">
          <button 
            onClick={() => setIsBookmarked(!isBookmarked)}
            className={cn(
              "h-10 w-10 rounded-full flex items-center justify-center transition-all active:scale-90",
              isBookmarked ? "bg-velo-accent text-velo-black" : "bg-white/5 text-white/60"
            )}
          >
            <Bookmark className={cn("w-5 h-5", isBookmarked && "fill-current")} />
          </button>
          
          <div className="flex items-center gap-6">
            <button 
              onClick={handlePrev}
              className="h-12 w-12 flex items-center justify-center text-white/60 active:scale-90 transition-transform"
            >
              <SkipBack className="w-8 h-8" />
            </button>
            <button 
              onClick={() => {
                if (isPlaying) {
                  audioRef.current?.pause();
                  setIsPlaying(false);
                } else {
                  if (audioUrl) {
                    audioRef.current?.play();
                    setIsPlaying(true);
                  } else {
                    handleGenerate();
                  }
                }
              }}
              className="h-20 w-20 rounded-full bg-velo-white text-velo-black flex items-center justify-center shadow-2xl shadow-white/20 active:scale-95 transition-transform"
            >
              {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
            </button>
            <button 
              onClick={handleNext}
              className="h-12 w-12 flex items-center justify-center text-white/60 active:scale-90 transition-transform"
            >
              <SkipForward className="w-8 h-8" />
            </button>
          </div>

          <div className="relative">
            <button 
              onClick={() => setShowVolume(!showVolume)}
              className={cn(
                "h-10 w-10 rounded-full flex items-center justify-center transition-all active:scale-90",
                showVolume ? "bg-white/20 text-white" : "bg-white/5 text-white/60"
              )}
            >
              <Volume2 className="w-5 h-5" />
            </button>
            
            <AnimatePresence>
              {showVolume && (
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.9 }}
                  className="absolute bottom-14 right-0 bg-velo-muted border border-white/10 p-4 rounded-3xl shadow-2xl z-50 w-12 flex flex-col items-center gap-4"
                >
                  <div className="h-32 w-2 bg-white/10 rounded-full relative">
                    <input 
                      type="range"
                      min="0"
                      max="100"
                      value={volume}
                      onChange={(e) => setVolume(parseInt(e.target.value))}
                      className="absolute inset-0 w-32 h-8 -rotate-90 origin-center cursor-pointer opacity-0 z-10"
                      style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%) rotate(-90deg)' }}
                    />
                    <div 
                      className="absolute bottom-0 left-0 right-0 bg-velo-accent rounded-full"
                      style={{ height: `${volume}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-bold text-velo-accent">{volume}%</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Voice Notes List */}
      <div className="space-y-4 mb-8">
        <div className="flex justify-between items-center px-2">
          <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">Voice Notes</h3>
          <span className="text-[10px] text-white/40 font-bold">{voiceNotes.length} saved</span>
        </div>
        
        <div className="space-y-3">
          {voiceNotes.length === 0 ? (
            <div className="glass-card p-8 text-center space-y-2">
              <Mic className="w-8 h-8 text-white/10 mx-auto" />
              <p className="text-xs text-white/40">No voice notes yet. Start recording your thoughts!</p>
            </div>
          ) : (
            voiceNotes.map(note => (
              <motion.div 
                key={note.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className={cn(
                  "glass-card p-4 flex items-center gap-4 group transition-all",
                  activeVoiceNoteId === note.id ? "border-velo-accent/50 bg-velo-accent/5" : "hover:bg-white/5"
                )}
              >
                <button 
                  onClick={() => playVoiceNote(note)}
                  className={cn(
                    "h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                    activeVoiceNoteId === note.id ? "bg-velo-accent text-velo-black" : "bg-white/5 text-white/60"
                  )}
                >
                  {activeVoiceNoteId === note.id && isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{note.title}</p>
                  <div className="flex items-center gap-2 text-[10px] text-white/40 font-medium">
                    <Clock className="w-3 h-3" />
                    <span>{formatTime(note.duration)}</span>
                    <span>•</span>
                    <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <button 
                  onClick={() => onDeleteVoiceNote(note.id)}
                  className="p-2 rounded-lg bg-white/5 text-white/20 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.div>
            ))
          )}
        </div>
      </div>

      {/* Recording UI - Thumb Zone */}
      <div className="mt-auto sticky bottom-0 bg-gradient-to-t from-velo-black pt-8 pb-4">
        {isRecording ? (
          <div className="glass-card p-6 flex items-center justify-between border-velo-accent/30 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-red-500 animate-ping" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-white uppercase tracking-widest">Recording...</p>
                <p className="text-2xl font-mono font-bold text-velo-accent">{formatTime(recordingTime)}</p>
              </div>
            </div>
            <button 
              onClick={stopRecording}
              className="h-14 w-14 rounded-2xl bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-500/20 active:scale-90 transition-transform"
            >
              <StopCircle className="w-8 h-8" />
            </button>
          </div>
        ) : (
          <button 
            onClick={startRecording}
            disabled={isGenerating}
            className="btn-secondary w-full group relative overflow-hidden h-16"
          >
            <div className="absolute inset-0 bg-velo-accent/10 translate-y-full group-hover:translate-y-0 transition-transform" />
            <Mic className="w-6 h-6 text-velo-accent" />
            <span className="font-display font-bold text-lg">{isGenerating ? 'Processing...' : 'Record Voice Note'}</span>
          </button>
        )}
      </div>

      <audio 
        ref={audioRef} 
        src={audioUrl || undefined} 
        onEnded={() => setIsPlaying(false)} 
        onTimeUpdate={handleTimeUpdate}
      />
    </div>
  );
}
