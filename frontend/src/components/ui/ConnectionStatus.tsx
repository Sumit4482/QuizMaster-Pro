'use client';

import React from 'react';
import { CheckCircleIcon, ExclamationCircleIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

interface ConnectionStatusProps {
  isConnected: boolean;
  isConnecting?: boolean;
  isReconnecting?: boolean;
  reconnectAttempts?: number;
  latency?: number;
  error?: string;
  className?: string;
}

export function ConnectionStatus({
  isConnected,
  isConnecting = false,
  isReconnecting = false,
  reconnectAttempts = 0,
  latency,
  error,
  className = ''
}: ConnectionStatusProps) {
  const getStatusInfo = () => {
    if (isConnected) {
      return {
        icon: CheckCircleIcon,
        color: 'text-success-400',
        bgColor: 'bg-success-400',
        text: latency ? `Connected (${latency}ms)` : 'Connected',
        pulse: false
      };
    }
    
    if (isReconnecting) {
      return {
        icon: ArrowPathIcon,
        color: 'text-warning-300',
        bgColor: 'bg-warning-300',
        text: `Reconnecting... (${reconnectAttempts})`,
        pulse: true
      };
    }
    
    if (isConnecting) {
      return {
        icon: ArrowPathIcon,
        color: 'text-volt-400',
        bgColor: 'bg-volt-400',
        text: 'Connecting...',
        pulse: true
      };
    }
    
    return {
      icon: ExclamationCircleIcon,
      color: 'text-error-400',
      bgColor: 'bg-error-500',
      text: error || 'Disconnected',
      pulse: false
    };
  };

  const { icon: Icon, color, bgColor, text, pulse } = getStatusInfo();

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {/* Status Indicator Dot */}
      <div className="relative">
        <div className={`w-2.5 h-2.5 rounded-full ${bgColor}`} />
        {pulse && (
          <div className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${bgColor} animate-ping opacity-75`} />
        )}
      </div>
      
      {/* Status Icon and Text */}
      <div className="flex items-center space-x-1">
        <Icon className={`w-4 h-4 ${color} ${pulse ? 'animate-spin' : ''}`} />
        <span className={`font-mono text-xs font-medium uppercase tracking-widest ${color}`}>
          {text}
        </span>
      </div>

      {/* Latency Badge */}
      {isConnected && latency && (
        <div className={`num rounded-md px-2 py-0.5 text-[11px] font-semibold ${
          latency < 100
            ? 'bg-success-400/10 text-success-400'
            : latency < 300
              ? 'bg-warning-400/10 text-warning-300'
              : 'bg-error-500/10 text-error-400'
        }`}>
          {latency}ms
        </div>
      )}
    </div>
  );
}

// Simplified version for compact displays
export function ConnectionIndicator({ 
  isConnected, 
  isConnecting, 
  className = '' 
}: Pick<ConnectionStatusProps, 'isConnected' | 'isConnecting' | 'className'>) {
  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <div className={`w-2 h-2 rounded-full ${
        isConnected ? 'bg-success-400' : isConnecting ? 'bg-warning-300 animate-pulse' : 'bg-error-500'
      }`} />
      <span className={`font-mono text-[11px] uppercase tracking-widest ${
        isConnected ? 'text-ink-400' :
        isConnecting ? 'text-warning-300' :
        'text-error-400'
      }`}>
        {isConnected ? 'Online' : isConnecting ? 'Connecting...' : 'Offline'}
      </span>
    </div>
  );
}

export default ConnectionStatus;
