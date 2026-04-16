import React, { useState, useRef } from 'react';

interface InlineEventFormProps {
  defaults?: Record<string, any>;
  onSubmit: (data: Record<string, any>, imageFile?: File) => void;
  onCancel: () => void;
  compact?: boolean; // true for sidebar
}

const CATEGORIES = ['Social', 'Sports', 'Tech', 'Wellness', 'Food', 'Music', 'Art', 'Gaming', 'Travel', 'Books', 'General'];

export const InlineEventForm: React.FC<InlineEventFormProps> = ({ defaults, onSubmit, onCancel, compact }) => {
  const d = defaults || {} as Record<string, any>;
  const [title, setTitle] = useState(d.title || '');
  const [description, setDescription] = useState(d.description || '');
  const [category, setCategory] = useState(d.category || 'Social');
  const [location, setLocation] = useState(d.locationName || '');
  const [date, setDate] = useState(d.date || '');
  const [time, setTime] = useState(d.time || '');
  const [duration, setDuration] = useState(d.durationMinutes?.toString() || '60');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const startTime = date && time ? `${date}T${time}:00` : new Date(Date.now() + 86400000).toISOString();
      onSubmit({
        title: title.trim(),
        description: description.trim(),
        category,
        locationName: location.trim() || 'TBD',
        startTime,
        durationMinutes: parseInt(duration) || 60,
      }, imageFile || undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none bg-white text-gray-900 focus:border-blue-400 transition-colors';
  const labelCls = 'block text-xs font-medium text-gray-600 mb-1';

  return (
    <div className="bg-white border-2 border-blue-200 rounded-2xl shadow-md overflow-hidden mx-1">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-2.5 flex items-center justify-between">
        <span className="text-white text-sm font-semibold">📅 Create Event</span>
        <button onClick={onCancel} className="text-white/80 hover:text-white text-lg leading-none">&times;</button>
      </div>

      <div className={`p-4 space-y-3 ${compact ? 'max-h-[320px] overflow-y-auto' : ''}`}>
        {/* Title */}
        <div>
          <label className={labelCls}>Event Title *</label>
          <input value={title} onChange={e => setTitle(e.target.value)} className={inputCls} placeholder="e.g. Sunday Brunch" />
        </div>

        {/* Cover Photo */}
        <div>
          <label className={labelCls}>Cover Photo</label>
          <input type="file" ref={fileRef} className="hidden" accept="image/*" onChange={handleImageChange} />
          <div
            onClick={() => fileRef.current?.click()}
            className="w-full h-24 border-2 border-dashed border-gray-300 rounded-lg overflow-hidden flex items-center justify-center text-gray-400 text-xs bg-gray-50 cursor-pointer hover:bg-gray-100 relative"
          >
            {imagePreview
              ? <img src={imagePreview} className="w-full h-full object-cover" alt="preview" />
              : <span>📷 Tap to upload cover photo</span>
            }
          </div>
          {imagePreview && (
            <button onClick={() => { setImageFile(null); setImagePreview(null); }} className="mt-1 text-[10px] text-red-500">✕ Remove</button>
          )}
        </div>

        {/* Description */}
        <div>
          <label className={labelCls}>Description</label>
          <textarea value={description} onChange={e => setDescription(e.target.value)} className={`${inputCls} h-16 resize-none`} placeholder="What's the plan?" />
        </div>

        {/* Category */}
        <div>
          <label className={labelCls}>Category</label>
          <select value={category} onChange={e => setCategory(e.target.value)} className={inputCls}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Date + Time row */}
        <div className={compact ? 'space-y-3' : 'grid grid-cols-2 gap-3'}>
          <div>
            <label className={labelCls}>Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Time</label>
            <input type="time" value={time} onChange={e => setTime(e.target.value)} className={inputCls} />
          </div>
        </div>

        {/* Duration */}
        <div>
          <label className={labelCls}>Duration (minutes)</label>
          <input type="number" value={duration} onChange={e => setDuration(e.target.value)} className={inputCls} placeholder="60" min="1" />
        </div>

        {/* Location */}
        <div>
          <label className={labelCls}>Location</label>
          <input value={location} onChange={e => setLocation(e.target.value)} className={inputCls} placeholder="e.g. Main Library, 123 Main St" />
        </div>
      </div>

      {/* Submit */}
      <div className="px-4 pb-4 pt-1 flex gap-2">
        <button onClick={onCancel} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 text-sm font-medium hover:bg-gray-200 transition-colors">Cancel</button>
        <button
          onClick={handleSubmit}
          disabled={!title.trim() || submitting}
          className={`flex-1 py-2.5 rounded-xl text-white text-sm font-bold transition-colors ${!title.trim() || submitting ? 'bg-gray-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
        >
          {submitting ? 'Creating…' : '🚀 Create Event'}
        </button>
      </div>
    </div>
  );
};
