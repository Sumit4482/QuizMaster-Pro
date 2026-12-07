'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useRoom } from '@/contexts/SocketContext';
import { Button } from '@/components/ui/Button';
import { Modal, SwitchRow, SPINNER_ON_VOLT } from '@/components/game/stage';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRoomCreated?: (room: any) => void;
}

interface RoomSettings {
  allowSpectators: boolean;
  allowReconnection: boolean;
  autoStart: boolean;
  questionTimeLimit: number;
  showCorrectAnswers: boolean;
  allowHints: boolean;
  shuffleQuestions: boolean;
  shuffleAnswers: boolean;
  requireApproval: boolean;
}

function Stepper({ id, value, min, max, onChange, label, disabled }: { id: string; value: number; min: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  return (
    <div className="flex items-center overflow-hidden rounded-xl bg-ink-950/70 ring-1 ring-white/[0.08]">
      <button type="button" aria-label={`Decrease ${label}`} disabled={disabled} onClick={() => onChange(Math.max(min, value - 1))} className="px-4 py-3 text-lg text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50 disabled:opacity-40">
        −
      </button>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseInt(e.target.value) || min)}
        className="num w-full min-w-0 border-0 bg-transparent py-3 text-center text-xl font-bold text-ink-50 [appearance:textfield] focus:outline-none focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" aria-label={`Increase ${label}`} disabled={disabled} onClick={() => onChange(Math.min(max, value + 1))} className="px-4 py-3 text-lg text-ink-300 transition-colors hover:bg-white/5 hover:text-ink-50 disabled:opacity-40">
        +
      </button>
    </div>
  );
}

export function CreateRoomModal({ isOpen, onClose, onRoomCreated }: CreateRoomModalProps) {
  const router = useRouter();
  const { createRoom } = useRoom();
  const [isCreating, setIsCreating] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    maxPlayers: 10,
    isPrivate: false,
    password: '',
  });

  const [settings, setSettings] = useState<RoomSettings>({
    allowSpectators: true,
    allowReconnection: true,
    autoStart: false,
    questionTimeLimit: 30,
    showCorrectAnswers: true,
    allowHints: false,
    shuffleQuestions: true,
    shuffleAnswers: true,
    requireApproval: false,
  });

  // Handle form field changes
  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSettingChange = (setting: keyof RoomSettings, value: any) => {
    setSettings(prev => ({ ...prev, [setting]: value }));
  };

  // Handle form submission with improved validation
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Validate form data
    if (!formData.name.trim()) {
      setError('Room name is required');
      return;
    }

    if (formData.name.trim().length < 3) {
      setError('Room name must be at least 3 characters long');
      return;
    }

    if (formData.name.length > 100) {
      setError('Room name cannot exceed 100 characters');
      return;
    }

    if (formData.maxPlayers < 2) {
      setError('Minimum 2 players required');
      return;
    }

    if (formData.maxPlayers > 50) {
      setError('Maximum 50 players allowed');
      return;
    }

    if (formData.isPrivate && formData.password && formData.password.length > 100) {
      setError('Password cannot exceed 100 characters');
      return;
    }

    // Validate settings
    if (settings.questionTimeLimit < 10) {
      setError('Question time limit must be at least 10 seconds');
      return;
    }

    if (settings.questionTimeLimit > 300) {
      setError('Question time limit cannot exceed 300 seconds (5 minutes)');
      return;
    }

    setIsCreating(true);
    try {
      const roomData: {
        name: string;
        maxPlayers: number;
        isPrivate: boolean;
        password?: string;
        settings: any;
      } = {
        name: formData.name.trim(),
        maxPlayers: formData.maxPlayers,
        isPrivate: formData.isPrivate,
        settings,
      };

      if (formData.isPrivate && formData.password) {
        roomData.password = formData.password;
      }

      const createdRoom = await createRoom(roomData);
      
      // Navigate to the created room using Next.js router
      router.push(`/room/${createdRoom.code}`);
      
      onRoomCreated?.(createdRoom);
      onClose();
      
      // Reset form
      resetForm();
    } catch (error: any) {
      console.error('Failed to create room:', error);
      
      // Handle specific errors
      const errorMessage = error.message || 'Failed to create room';
      
      if (errorMessage.includes('TOO_MANY_ROOMS')) {
        setError('You can only create up to 5 rooms at a time. Please delete some existing rooms first.');
      } else if (errorMessage.includes('INVALID_ROOM_NAME')) {
        setError('Invalid room name. Please use a different name.');
      } else if (errorMessage.includes('INVALID_MAX_PLAYERS')) {
        setError('Invalid number of maximum players. Must be between 2 and 50.');
      } else if (errorMessage.includes('INVALID_PASSWORD')) {
        setError('Password is too long. Must be 100 characters or less.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsCreating(false);
    }
  };

  // Helper function to reset form
  const resetForm = () => {
    setFormData({
      name: '',
      maxPlayers: 10,
      isPrivate: false,
      password: '',
    });
    setSettings({
      allowSpectators: true,
      allowReconnection: true,
      autoStart: false,
      questionTimeLimit: 30,
      showCorrectAnswers: true,
      allowHints: false,
      shuffleQuestions: true,
      shuffleAnswers: true,
      requireApproval: false,
    });
    setShowAdvanced(false);
    setError(null);
  };

  // Handle close
  const handleClose = () => {
    if (isCreating) return;
    resetForm();
    onClose();
  };

  // Handle input changes with validation feedback
  const handleInputChangeWithValidation = (field: string, value: any) => {
    handleInputChange(field, value);
    
    // Clear error when user starts fixing the issue
    if (error) {
      if (field === 'name' && value.trim()) {
        setError(null);
      } else if (field === 'maxPlayers' && value >= 2 && value <= 50) {
        setError(null);
      } else if (field === 'password' && (!formData.isPrivate || value.length <= 100)) {
        setError(null);
      }
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      locked={isCreating}
      size="md"
      eyebrow="New game"
      title="Create a room"
      subtitle="You'll get a code to share as soon as it's up."
      footer={
        <div className="flex gap-3">
          <Button type="button" variant="ghost" onClick={handleClose} disabled={isCreating} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" form="create-room-form" size="lg" disabled={isCreating || !formData.name.trim()} className="flex-[2] font-display font-extrabold">
            {isCreating ? <LoadingSpinner size="sm" className={SPINNER_ON_VOLT} /> : 'Create room'}
          </Button>
        </div>
      }
    >
      <form id="create-room-form" onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="room-name" className="form-label mb-2">
            Room name
          </label>
          <input
            id="room-name"
            type="text"
            value={formData.name}
            onChange={(e) => handleInputChangeWithValidation('name', e.target.value)}
            placeholder="Friday night trivia"
            maxLength={100}
            required
            autoFocus
            disabled={isCreating}
            aria-invalid={!!error && error.includes('name')}
            className={`form-input !py-3.5 !text-base ${error && error.includes('name') ? '!border-error-500' : ''}`}
          />
        </div>

        <div>
          <label htmlFor="max-players" className="form-label mb-2">
            Max players
          </label>
          <Stepper disabled={isCreating} id="max-players" label="max players" value={formData.maxPlayers} min={2} max={50} onChange={(n) => handleInputChangeWithValidation('maxPlayers', n)} />
        </div>

        <div className="rounded-2xl bg-ink-950/60 p-1 ring-1 ring-white/[0.06]">
          <SwitchRow
            label="Private room"
            description="Hidden from the public lobby. Join by code only."
            checked={formData.isPrivate}
            onChange={(v) => handleInputChange('isPrivate', v)}
            disabled={isCreating}
          />
        </div>

        <AnimatePresence initial={false}>
          {formData.isPrivate && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <label htmlFor="room-password" className="form-label mb-2">
                Password (optional)
              </label>
              <input
                id="room-password"
                type="password"
                value={formData.password}
                onChange={(e) => handleInputChangeWithValidation('password', e.target.value)}
                placeholder="Leave blank for code-only access"
                maxLength={100}
                disabled={isCreating}
                className="form-input"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          disabled={isCreating}
          aria-expanded={showAdvanced}
          className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-sm font-semibold text-ink-300 transition-colors hover:text-ink-50"
        >
          Game settings
          <ChevronDownIcon className={`h-4 w-4 transition-transform duration-300 ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>

        <AnimatePresence initial={false}>
          {showAdvanced && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="-mt-3 overflow-hidden">
              <div className="space-y-4">
                <div className="divide-y divide-white/[0.05] rounded-2xl bg-ink-950/60 p-1 ring-1 ring-white/[0.06]">
                  <SwitchRow label="Allow spectators" checked={settings.allowSpectators} onChange={(v) => handleSettingChange('allowSpectators', v)} disabled={isCreating} />
                  <SwitchRow label="Allow reconnection" checked={settings.allowReconnection} onChange={(v) => handleSettingChange('allowReconnection', v)} disabled={isCreating} />
                  <SwitchRow label="Show correct answers" checked={settings.showCorrectAnswers} onChange={(v) => handleSettingChange('showCorrectAnswers', v)} disabled={isCreating} />
                  <SwitchRow label="Shuffle questions" checked={settings.shuffleQuestions} onChange={(v) => handleSettingChange('shuffleQuestions', v)} disabled={isCreating} />
                </div>
                <div>
                  <label htmlFor="time-limit" className="form-label mb-2">
                    Seconds per question
                  </label>
                  <Stepper disabled={isCreating} id="time-limit" label="time limit" value={settings.questionTimeLimit} min={10} max={300} onChange={(n) => handleSettingChange('questionTimeLimit', n)} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-xl bg-error-500/10 px-3.5 py-2.5 text-sm text-error-300 ring-1 ring-error-500/25"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </form>
    </Modal>
  );
}
