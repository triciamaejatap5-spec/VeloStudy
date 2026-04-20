import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Clock, 
  BookOpen, 
  Bell,
  Calendar as CalendarIcon,
  X
} from 'lucide-react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  addDays, 
  isToday
} from 'date-fns';
import { CalendarEvent } from '../types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface CalendarViewProps {
  events: CalendarEvent[];
  onAddEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
}

export default function CalendarView({ events, onAddEvent, onDeleteEvent }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEvent, setNewEvent] = useState<Partial<CalendarEvent>>({
    type: 'session',
    title: '',
    subject: '',
    dateTime: new Date()
  });

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  const renderHeader = () => (
    <div className="flex items-center justify-between mb-8">
      <div className="space-y-1">
        <h2 className="text-3xl font-display font-bold">{format(currentMonth, 'MMMM')}</h2>
        <p className="text-velo-accent font-bold tracking-widest uppercase text-xs">{format(currentMonth, 'yyyy')}</p>
      </div>
      <div className="flex gap-2">
        <button onClick={prevMonth} className="h-10 w-10 rounded-xl bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <button onClick={nextMonth} className="h-10 w-10 rounded-xl bg-white/5 flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all">
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );

  const renderDays = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return (
      <div className="grid grid-cols-7 mb-4">
        {days.map(day => (
          <div key={day} className="text-center text-[10px] font-bold text-white/20 uppercase tracking-widest py-2">
            {day}
          </div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const rows = [];
    let days = [];
    let day = startDate;

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        const formattedDate = format(day, 'd');
        const cloneDay = day;
        const dayEvents = events.filter(e => isSameDay(new Date(e.dateTime), cloneDay));

        days.push(
          <div
            key={day.toString()}
            className={cn(
              "relative h-14 flex flex-col items-center justify-center cursor-pointer transition-all border border-transparent",
              !isSameMonth(day, monthStart) ? "text-white/10" : "text-white",
              isSameDay(day, selectedDate) ? "bg-velo-accent/10 border-velo-accent/30 rounded-2xl" : "hover:bg-white/5 rounded-2xl",
              isToday(day) && !isSameDay(day, selectedDate) && "text-velo-accent"
            )}
            onClick={() => setSelectedDate(cloneDay)}
          >
            <span className={cn(
              "text-sm font-bold z-10",
              isToday(day) && "relative after:absolute after:-top-1 after:-right-1 after:w-1 after:h-1 after:bg-velo-accent after:rounded-full"
            )}>
              {formattedDate}
            </span>
            
            {/* Event Indicators */}
            <div className="flex gap-0.5 mt-1">
              {dayEvents.slice(0, 3).map((e, idx) => (
                <div 
                  key={idx} 
                  className={cn(
                    "w-1 h-1 rounded-full",
                    e.type === 'deadline' ? "bg-red-500" : "bg-velo-accent"
                  )} 
                />
              ))}
              {dayEvents.length > 3 && <div className="w-1 h-1 rounded-full bg-white/30" />}
            </div>
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div className="grid grid-cols-7 gap-1" key={day.toString()}>
          {days}
        </div>
      );
      days = [];
    }
    return <div className="space-y-1">{rows}</div>;
  };

  const selectedDayEvents = events.filter(e => isSameDay(new Date(e.dateTime), selectedDate));

  return (
    <div className="h-full flex flex-col pb-24 overflow-y-auto scrollbar-hide">
      {renderHeader()}
      
      <div className="glass-card p-4 mb-8">
        {renderDays()}
        {renderCells()}
      </div>

      <div className="flex-1 space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">
            {isToday(selectedDate) ? "Today's Agenda" : format(selectedDate, 'MMM d, yyyy')}
          </h3>
          <button 
            onClick={() => setShowAddModal(true)}
            className="h-8 w-8 rounded-lg bg-velo-accent text-velo-black flex items-center justify-center active:scale-90 transition-transform"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          {selectedDayEvents.length === 0 ? (
            <div className="glass-card p-8 text-center space-y-2">
              <CalendarIcon className="w-8 h-8 text-white/10 mx-auto" />
              <p className="text-xs text-white/40">No events scheduled for this day.</p>
            </div>
          ) : (
            selectedDayEvents.map(event => (
              <motion.div 
                key={event.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card p-4 flex items-center gap-4 relative overflow-hidden group"
              >
                <div className={cn(
                  "absolute left-0 top-0 bottom-0 w-1",
                  event.type === 'deadline' ? "bg-red-500" : "bg-velo-accent"
                )} />
                <div className={cn(
                  "h-12 w-12 rounded-xl flex items-center justify-center shrink-0",
                  event.type === 'deadline' ? "bg-red-500/10 text-red-500" : "bg-velo-accent/10 text-velo-accent"
                )}>
                  {event.type === 'deadline' ? <Bell className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{event.title}</p>
                  <div className="flex items-center gap-2 text-[10px] text-white/40 font-medium">
                    <Clock className="w-3 h-3" />
                    <span>{format(new Date(event.dateTime), 'hh:mm a')}</span>
                    <span>•</span>
                    <span className="uppercase tracking-widest">{event.subject}</span>
                  </div>
                </div>
                <button 
                  onClick={() => onDeleteEvent(event.id)}
                  className="p-2 rounded-lg bg-white/5 text-white/20 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            ))
          )}
        </div>
      </div>

      {/* Add Event Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-end justify-center p-4 bg-velo-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="w-full max-w-md bg-velo-muted border border-white/10 rounded-t-[40px] p-8 space-y-8"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-display font-bold">Add Event</h3>
                <button onClick={() => setShowAddModal(false)} className="text-white/40 font-bold uppercase text-[10px] tracking-widest">Cancel</button>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-2">Title</label>
                  <input 
                    type="text"
                    value={newEvent.title}
                    onChange={e => setNewEvent({...newEvent, title: e.target.value})}
                    placeholder="e.g. Physics Exam"
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:border-velo-accent transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-2">Type</label>
                    <select 
                      value={newEvent.type}
                      onChange={e => setNewEvent({...newEvent, type: e.target.value as any})}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:border-velo-accent transition-colors appearance-none"
                    >
                      <option value="session">Study Session</option>
                      <option value="deadline">Deadline</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-2">Subject</label>
                    <input 
                      type="text"
                      value={newEvent.subject}
                      onChange={e => setNewEvent({...newEvent, subject: e.target.value})}
                      placeholder="e.g. Physics"
                      className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:border-velo-accent transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest ml-2">Time</label>
                  <input 
                    type="time"
                    onChange={e => {
                      const [hours, minutes] = e.target.value.split(':');
                      const date = new Date(selectedDate);
                      date.setHours(parseInt(hours), parseInt(minutes));
                      setNewEvent({...newEvent, dateTime: date});
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:border-velo-accent transition-colors"
                  />
                </div>

                <button 
                  onClick={() => {
                    if (newEvent.title && newEvent.subject) {
                      onAddEvent({
                        ...newEvent as CalendarEvent,
                        id: Math.random().toString(36).substr(2, 9)
                      });
                      setShowAddModal(false);
                      setNewEvent({ type: 'session', title: '', subject: '', dateTime: new Date() });
                    }
                  }}
                  className="btn-primary w-full h-16 text-lg"
                >
                  Create Event
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
