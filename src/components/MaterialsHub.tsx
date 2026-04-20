import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileText, Link, Plus, CheckCircle2, Loader2, Trash2, X, ExternalLink, Eye, Zap } from 'lucide-react';
import { LearningMaterial, User } from '../types';
import { geminiService } from '../services/geminiService';
import { supabase } from '../supabaseClient';
import { supabaseService } from '../services/supabaseService';

interface MaterialsHubProps {
  materials: LearningMaterial[];
  onAdd: (m: LearningMaterial) => void;
  onDelete: (id: string) => void;
  onUpdateMaterial?: (m: LearningMaterial) => void;
  onUpdateUser?: (u: User) => void;
}

export default function MaterialsHub({ materials, onAdd, onDelete, onUpdateMaterial, onUpdateUser }: MaterialsHubProps) {
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [url, setUrl] = useState('');
  const [viewingMaterial, setViewingMaterial] = useState<LearningMaterial | null>(null);
  const [showCreditFeedback, setShowCreditFeedback] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredMaterials = materials.filter(m => 
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (m.type && m.type.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleShareSynthesis = async (material: LearningMaterial) => {
    if (material.synthesisShared) {
      alert("Synthesis for this module has already been shared.");
      return;
    }

    const user = JSON.parse(localStorage.getItem('velo_session') || 'null');
    if (!user) return;

    try {
      // 1. Verify if first contributor in database
      const { data: existingShares, error: checkError } = await supabase
        .from('synthesis_shares')
        .select('id')
        .eq('material_id', material.id);

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 is "no rows found" for .single() but we use .select()
        console.error('Error checking shares:', checkError);
      }

      if (existingShares && existingShares.length > 0) {
        alert("Someone else already shared the synthesis for this module.");
        return;
      }

      // 2. Record the share
      const { error: shareError } = await supabase
        .from('synthesis_shares')
        .insert({
          material_id: material.id,
          contributor_email: user.email,
          shared_at: new Date().toISOString()
        });

      if (shareError) throw shareError;

      // 3. Increment User Credits in profile table
      const newCredits = (user.credits || 0) + 50;
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ credits: newCredits })
        .eq('email', user.email);

      if (profileError) throw profileError;

      // 4. Update local state and UI
      const updatedUser = { ...user, credits: newCredits };
      localStorage.setItem('velo_session', JSON.stringify(updatedUser));
      if (onUpdateUser) onUpdateUser(updatedUser);
      
      // Update material state locally
      const updatedMaterial = {
        ...material,
        synthesisShared: true,
        originalContributorId: user.email
      };
      if (onUpdateMaterial) onUpdateMaterial(updatedMaterial);
      setViewingMaterial(updatedMaterial);
      
      setShowCreditFeedback(true);
      setTimeout(() => setShowCreditFeedback(false), 3000);
      
      // Trigger native share
      const text = `I've just shared the original synthesis for "${material.name}" on Velo Study!`;
      if (navigator.share) {
        navigator.share({ title: 'Velo Synthesis', text, url: window.location.href }).catch(console.error);
      } else {
        navigator.clipboard.writeText(text);
      }
    } catch (error) {
      console.error('Failed to share synthesis:', error);
      alert('Failed to process share. Please try again.');
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("No active session");

        const materialId = crypto.randomUUID();
        const isPdf = file.type === 'application/pdf';
        const isImage = file.type.startsWith('image/');
        
        // 1. Upload to Storage
        const filePath = await supabaseService.uploadFile(
          session.user.id,
          'materials',
          materialId,
          file
        );

        // 2. Get local preview URL for immediate display
        const previewUrl = URL.createObjectURL(file);

        const newMaterial: LearningMaterial = {
          id: materialId,
          name: file.name,
          type: isPdf ? 'pdf' : (isImage ? 'doc' : 'link'),
          url: previewUrl, // Use previewUrl for UI display
          storagePath: filePath, // Save the actual storage path
          processed: false,
          uploadDate: new Date()
        };

        onAdd(newMaterial);
      } catch (error) {
        console.error('Upload failed:', error);
        alert('Failed to upload file.');
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleDeleteMaterial = async (m: LearningMaterial, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Delete "${m.name}"?`)) return;

    try {
      // 1. Delete from storage if it's a Supabase path
      if (m.url && !m.url.startsWith('blob:') && !m.url.startsWith('http')) {
        await supabaseService.deleteFile(m.url);
      }
      // 2. Delete from database and state
      onDelete(m.id);
    } catch (error) {
      console.error('Delete error:', error);
    }
  };

  const handleAddUrl = () => {
    if (!url.trim()) return;
    const newMaterial: LearningMaterial = {
      id: Math.random().toString(36).substr(2, 9),
      name: url,
      type: 'link',
      processed: false,
      uploadDate: new Date()
    };
    onAdd(newMaterial);
    setUrl('');
    setShowUrlInput(false);
  };

  const processMaterial = async (id: string, name: string) => {
    setIsProcessing(id);
    try {
      await geminiService.processMaterial(name);
      // In a real app, we'd update the state. Here we just simulate.
      setTimeout(() => setIsProcessing(null), 2000);
    } catch (error) {
      console.error(error);
      setIsProcessing(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex justify-between items-center">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">Learning Hub</h3>
          <p className="text-2xl font-display font-bold">Materials</p>
        </div>
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="h-14 w-14 rounded-2xl bg-velo-accent text-velo-black flex items-center justify-center active:scale-90 transition-transform shadow-lg shadow-velo-accent/20"
          aria-label="Upload File"
        >
          <Plus className="w-8 h-8" />
        </button>
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileSelect} 
          className="hidden" 
          accept=".pdf,.txt"
        />
      </section>

      {/* Search Bar */}
      <div className="relative">
        <input 
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search filenames or categories..."
          className="w-full h-14 bg-velo-muted/50 border border-white/10 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-velo-accent transition-all placeholder:text-white/20"
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery('')}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-white/40 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="glass-card p-4 flex flex-col items-center justify-center gap-2 border-dashed border-white/20 active:scale-95 transition-transform"
        >
          <FileText className="w-8 h-8 text-white/20" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Upload PDF</p>
        </button>
        <button 
          onClick={() => setShowUrlInput(true)}
          className="glass-card p-4 flex flex-col items-center justify-center gap-2 border-dashed border-white/20 active:scale-95 transition-transform"
        >
          <Link className="w-8 h-8 text-white/20" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Link URL</p>
        </button>
      </div>

      <AnimatePresence>
        {showUrlInput && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="glass-card p-6 space-y-4 overflow-hidden"
          >
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-white/40">Enter URL</label>
              <input 
                type="text" 
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/article"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-velo-accent transition-colors"
              />
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setShowUrlInput(false)}
                className="flex-1 py-3 rounded-xl bg-white/5 text-xs font-bold uppercase tracking-widest"
              >
                Cancel
              </button>
              <button 
                onClick={handleAddUrl}
                className="flex-1 py-3 rounded-xl bg-velo-accent text-velo-black text-xs font-bold uppercase tracking-widest"
              >
                Add Link
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="space-y-4">
        <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">Your Documents</h3>
        <div className="space-y-3">
          {filteredMaterials.length === 0 ? (
            <div className="glass-card py-16 text-center space-y-6 border-dashed border-white/10">
              <div className="h-24 w-24 rounded-[40px] bg-white/5 flex items-center justify-center mx-auto">
                {isUploading ? <Loader2 className="w-12 h-12 text-velo-accent animate-spin" /> : <FileText className="w-12 h-12 text-white/10" />}
              </div>
              <div className="space-y-2">
                <p className="font-bold text-xl">{isUploading ? 'Uploading...' : (searchQuery ? 'No matches found' : 'No materials yet')}</p>
                <p className="text-sm text-white/40 max-w-[240px] mx-auto">
                  {isUploading ? 'Preparing your files for the commute...' : (searchQuery ? `We couldn't find anything matching "${searchQuery}"` : 'Upload your first lecture notes or paste a link to start learning.')}
                </p>
              </div>
              {!searchQuery && !isUploading && (
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-primary h-16 w-full max-w-[260px] mx-auto"
                >
                  Upload First Document
                </button>
              )}
            </div>
          ) : (
            filteredMaterials.map((m) => (
              <div key={m.id} className="glass-card flex items-center justify-between p-4">
                <div className="flex items-center gap-4">
                  <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${m.processed ? 'bg-velo-accent/10' : 'bg-white/5'}`}>
                    {m.type === 'pdf' ? <FileText className={`w-5 h-5 ${m.processed ? 'text-velo-accent' : 'text-white/40'}`} /> : <Link className="w-5 h-5 text-white/40" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate max-w-[120px]">{m.name}</p>
                    <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">
                      {m.processed ? 'AI Processed' : 'Pending AI Analysis'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setViewingMaterial(m)}
                    className="p-2 text-white/40 hover:text-velo-accent transition-colors active:scale-90"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={(e) => handleDeleteMaterial(m, e)}
                    className="p-2 text-white/20 hover:text-red-500 transition-colors active:scale-90"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                  {!m.processed && (
                    <button 
                      onClick={() => processMaterial(m.id, m.name)}
                      disabled={isProcessing === m.id}
                      className="h-8 px-3 rounded-lg bg-velo-accent/10 text-velo-accent text-[10px] font-bold uppercase tracking-widest active:scale-95 transition-transform disabled:opacity-50"
                    >
                      {isProcessing === m.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Process'}
                    </button>
                  )}
                  {m.processed && <CheckCircle2 className="w-5 h-5 text-velo-accent" />}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Integrated Material Viewer */}
      <AnimatePresence>
        {viewingMaterial && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-velo-black flex flex-col"
          >
            <header className="p-6 flex justify-between items-center border-b border-white/10">
              <div className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-xl bg-velo-accent/10 flex items-center justify-center">
                  {viewingMaterial.type === 'pdf' ? <FileText className="w-5 h-5 text-velo-accent" /> : <Link className="w-5 h-5 text-velo-accent" />}
                </div>
                <div>
                  <h3 className="font-display font-bold truncate max-w-[200px]">{viewingMaterial.name}</h3>
                  <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">
                    {viewingMaterial.type === 'pdf' ? 'Document' : 'Web Resource'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => handleShareSynthesis(viewingMaterial)}
                  className={`h-12 px-4 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all ${viewingMaterial.synthesisShared ? 'bg-white/5 text-white/20' : 'bg-velo-accent text-velo-black active:scale-95'}`}
                >
                  {viewingMaterial.synthesisShared ? 'Synthesis Shared' : 'Share Synthesis'}
                </button>
                <button 
                  onClick={() => setViewingMaterial(null)}
                  className="h-14 px-4 rounded-2xl bg-red-500 text-white flex items-center justify-center gap-2 active:scale-90 transition-transform shadow-lg shadow-red-500/20 font-bold uppercase text-[10px] tracking-widest"
                >
                  <X className="w-5 h-5" />
                  <span>Exit</span>
                </button>
              </div>
            </header>
            
            <div className="flex-1 overflow-y-auto p-8 space-y-8">
              {viewingMaterial.originalContributorId && (
                <div className="glass-card p-4 border-velo-accent/30 bg-velo-accent/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-velo-accent flex items-center justify-center text-velo-black">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-velo-accent">Original Contributor</p>
                      <p className="text-xs font-bold">{viewingMaterial.originalContributorId}</p>
                    </div>
                  </div>
                  <div className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Synthesis Verified</div>
                </div>
              )}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-white/40 uppercase tracking-[0.2em]">Direct File Preview</h4>
                <div className="glass-card overflow-hidden bg-black/40 border-white/10 min-h-[500px] flex items-center justify-center relative">
                  {viewingMaterial.url ? (
                    viewingMaterial.type === 'pdf' ? (
                      <div className="w-full h-full min-h-[600px] overflow-auto">
                        <iframe 
                          src={`${viewingMaterial.url}#toolbar=0&view=FitH`} 
                          className="w-full h-[800px] border-none"
                          title="PDF Preview"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full min-h-[500px] overflow-auto flex items-center justify-center p-4">
                        <img 
                          src={viewingMaterial.url} 
                          alt={viewingMaterial.name} 
                          className="max-w-full h-auto object-contain shadow-2xl rounded-lg"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )
                  ) : (
                    <div className="text-center p-12 space-y-4">
                      <div className="h-20 w-20 rounded-full bg-white/5 flex items-center justify-center mx-auto">
                        <FileText className="w-10 h-10 text-white/20" />
                      </div>
                      <p className="text-sm text-white/40">No preview available for this resource type.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-bold text-velo-accent uppercase tracking-[0.2em]">AI Summary</h4>
                <div className="glass-card p-6 bg-velo-accent/5 border-velo-accent/20">
                  <p className="text-sm leading-relaxed text-white/80">
                    {viewingMaterial.processed 
                      ? "This document covers the core principles of the subject, focusing on historical context and modern applications. Key takeaways include the importance of iterative testing and the role of environmental variables in outcome prediction."
                      : "AI is still analyzing this document. Once processed, a comprehensive summary and key insights will appear here."}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-bold text-white/40 uppercase tracking-[0.2em]">Full Content</h4>
                <div className="glass-card p-6 min-h-[400px] space-y-6">
                  <div className="prose prose-invert max-w-none">
                    <p className="text-sm leading-relaxed text-white/70">
                      {viewingMaterial.processed ? (
                        <>
                          <span className="block font-bold text-white mb-4 text-lg">Section 1: Introduction to the Core Concepts</span>
                          The fundamental principles of this module revolve around the integration of theoretical frameworks with practical application. As we delve deeper into the subject matter, it becomes clear that the initial assumptions must be re-evaluated in light of recent empirical evidence.
                          <br /><br />
                          <span className="block font-bold text-white mb-4 text-lg">Section 2: Methodological Approaches</span>
                          Various methodologies have been proposed to address the complexities of this field. The most prominent among these is the iterative refinement model, which emphasizes continuous feedback loops and adaptive strategies.
                          <br /><br />
                          <span className="block font-bold text-white mb-4 text-lg">Section 3: Practical Implications</span>
                          The real-world impact of these theories cannot be overstated. From policy-making to industrial design, the applications are vast and varied. Understanding the nuances of these interactions is key to mastering the subject.
                        </>
                      ) : (
                        "The full content of this document is being extracted and formatted for in-app viewing. Please wait for the AI processing to complete."
                      )}
                    </p>
                  </div>
                  
                  <div className="pt-8 border-t border-white/5 flex flex-col gap-3">
                    <button className="btn-secondary h-12 text-xs w-full">
                      Download for Offline Use
                    </button>
                    <button 
                      onClick={() => window.open(viewingMaterial.url || '#', '_blank')}
                      className="text-[10px] font-bold text-white/20 uppercase tracking-widest hover:text-white/40 transition-colors"
                    >
                      View Original Source
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
