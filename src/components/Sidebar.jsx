import React, { useState, memo } from 'react';
import { 
  Plus, 
  MessageSquare, 
  Key, 
  Sun, 
  Moon, 
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Check,
  Trash2,
  Download,
  Brain,
  FileDown,
  LogOut
} from 'lucide-react';

function Sidebar({
  conversations,
  activeId,
  onSelectConv,
  onNewChat,
  onDeleteConv,
  hasApiKey,
  onOpenApiKeyModal,
  isDarkMode,
  onToggleTheme,
  isCollapsed,
  onToggleCollapse,
  onExportChat,
  onExportPdf,
  onOpenMemoryModal,
  memoryCount = 0,
  user = null,
  onLogout
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = Number(localStorage.getItem('sidebarWidth'));
    return Number.isFinite(saved) && saved >= 200 && saved <= 420 ? saved : 260;
  });
  const [isResizing, setIsResizing] = useState(false);

  const startResize = (event) => {
    if (event.button !== 0 || isCollapsed) return;
    event.preventDefault();
    setIsResizing(true);
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    let latest = startWidth;
    const onMove = (moveEvent) => {
      latest = Math.max(200, Math.min(420, startWidth + moveEvent.clientX - startX));
      setSidebarWidth(latest);
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setIsResizing(false);
      localStorage.setItem('sidebarWidth', String(latest));
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleMobileClose = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768 && !isCollapsed) {
      onToggleCollapse();
    }
  };

  const handleConfirmDelete = (id, e) => {
    e.stopPropagation();
    onDeleteConv(id);
    setConfirmDeleteId(null);
  };

  const handleCancelDelete = (e) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {!isCollapsed && (
        <div
          onClick={onToggleCollapse}
          className="fixed inset-0 bg-ink-950/35 backdrop-blur-xs z-40 md:hidden animate-fade-in"
        />
      )}

      <aside 
        style={{ '--sidebar-w': `${sidebarWidth}px` }}
        className={`fixed md:relative inset-y-0 left-0 z-50 shrink-0 border-r border-[var(--border)] bg-[var(--sidebar)] flex flex-col h-full select-none font-sans shadow-2xl md:shadow-none ${
          isCollapsed
            ? '-translate-x-full md:translate-x-0 md:w-0 md:border-r-0 md:overflow-hidden w-[260px]'
            : 'translate-x-0 w-[260px] md:w-[var(--sidebar-w)]'
        } ${isResizing ? '' : 'transition-all duration-300 ease-in-out'}`}
      >
        {/* Manual resize handle (desktop, expanded only) */}
        {!isCollapsed && (
          <div
            onMouseDown={startResize}
            className="hidden md:block absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-blue-500/30 active:bg-blue-500/40 transition-colors z-[60]"
            title="Drag to resize sidebar"
          />
        )}
        {/* Header: Devnexes AI Brand / Collapse Toggle */}
        <div className="h-14 px-3.5 flex items-center justify-between shrink-0">
          {!isCollapsed ? (
            <>
              <div className="flex items-center space-x-2.5 animate-fade-in min-w-0">
                <img 
                  src="/devnexes-logo.png" 
                  alt="Devnexes AI" 
                  className="w-7 h-7 object-contain shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-display text-[17px] font-medium text-ink-900 dark:text-ink-50 tracking-[-0.01em] leading-none truncate">
                    Devnexes AI
                  </span>
                  <span className="text-[10px] text-ink-500 dark:text-ink-400 font-medium leading-none mt-1 tracking-[0.02em]">
                    Intelligent Agent
                  </span>
                </div>
              </div>
              <button
                onClick={onToggleCollapse}
                className="w-7.5 h-7.5 flex items-center justify-center rounded-lg text-ink-400 hover:text-ink-800 dark:hover:text-ink-100 hover:bg-[var(--hover)] transition-colors cursor-pointer shrink-0"
                title="Collapse Sidebar"
              >
                <PanelLeftClose size={16} />
              </button>
            </>
          ) : (
            <div className="w-full flex items-center justify-center relative group">
              <button
                onClick={onToggleCollapse}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-[var(--hover)] transition-all cursor-pointer"
                title="Expand Sidebar"
              >
                <PanelLeftOpen size={17} />
              </button>

              {/* Collapsed Tooltip */}
              <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50">
                  Expand Sidebar
                </div>
              </div>
            </div>
          )}
        </div>

        {/* New Chat Button */}
        <div className="px-3 pt-1 pb-2 shrink-0 flex items-center justify-center">
          {!isCollapsed ? (
            <button
              onClick={() => {
                onNewChat();
                handleMobileClose();
              }}
              className="w-full h-9 flex items-center justify-center space-x-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-[13px] font-medium shadow-xs shadow-blue-900/10 transition-all duration-200 cursor-pointer"
              title="Start New Chat"
            >
              <Plus size={15} strokeWidth={2.25} />
              <span>New Chat</span>
            </button>
          ) : (
            <div className="relative group">
              <button
                onClick={() => {
                  onNewChat();
                  handleMobileClose();
                }}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs shadow-blue-900/10 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
                title="New Chat"
              >
                <Plus size={16} strokeWidth={2.25} />
              </button>

              {/* Collapsed Tooltip */}
              <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50">
                  New Chat
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section Label (Expanded only) */}
        {!isCollapsed && (
          <div className="px-4 pt-2.5 pb-1.5 flex items-center justify-between text-[11.5px] font-medium text-ink-500 dark:text-ink-400 select-none shrink-0">
            <span>Recents</span>
            <span className="text-[10.5px] font-mono text-ink-400 dark:text-ink-500">
              {conversations.length}
            </span>
          </div>
        )}

        {/* Divider in Collapsed Mode */}
        {isCollapsed && (
          <div className="w-8 h-px bg-[var(--border)] mx-auto my-1 shrink-0" />
        )}

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-2 space-y-0.5 custom-scrollbar">
          {conversations.map((conv) => {
            const isActive = conv.id === activeId;
            const isConfirming = confirmDeleteId === conv.id;

            // Expanded delete confirmation inline
            if (isConfirming && !isCollapsed) {
              return (
                <div
                  key={conv.id}
                  className="flex items-center justify-between h-9 px-2.5 rounded-lg text-xs bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 animate-fade-in"
                >
                  <span className="truncate font-medium text-[12px]">Delete chat?</span>
                  <div className="flex items-center space-x-1 shrink-0 ml-1">
                    <button
                      onClick={(e) => handleConfirmDelete(conv.id, e)}
                      className="w-5 h-5 flex items-center justify-center rounded-md bg-rose-500 hover:bg-rose-600 text-white cursor-pointer transition-colors"
                      title="Confirm delete"
                    >
                      <Check size={11} strokeWidth={3} />
                    </button>
                    <button
                      onClick={handleCancelDelete}
                      className="w-5 h-5 flex items-center justify-center rounded-md bg-ink-200 dark:bg-ink-700 hover:bg-ink-300 dark:hover:bg-ink-600 text-ink-700 dark:text-ink-200 cursor-pointer transition-colors"
                      title="Cancel"
                    >
                      <X size={11} strokeWidth={3} />
                    </button>
                  </div>
                </div>
              );
            }

            // COLLAPSED MODE ITEM: Clean centered icon with right-floating hover popover
            if (isCollapsed) {
              return (
                <div key={conv.id} className="relative group flex items-center justify-center py-0.5">
                  <button
                    onClick={() => {
                      onSelectConv(conv.id);
                      handleMobileClose();
                    }}
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/80 border border-blue-200/90 dark:border-blue-800/80 text-blue-600 dark:text-blue-400 shadow-2xs'
                        : 'text-ink-400 dark:text-ink-500 hover:text-ink-800 dark:hover:text-ink-100 hover:bg-[var(--hover)] border border-transparent'
                    }`}
                  >
                    <MessageSquare size={15} />
                  </button>

                  {/* Floating Flyout Tooltip / Card on Hover */}
                  <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 animate-fade-in">
                    <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-ink-900/95 dark:bg-[var(--panel)] text-ink-100 text-xs shadow-2xl border border-ink-700/80 backdrop-blur-xl whitespace-nowrap max-w-xs">
                      <span className="truncate max-w-[180px] font-medium">
                        {conv.title || 'New Chat'}
                      </span>
                      {conversations.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteConv(conv.id);
                          }}
                          className="p-1 rounded-md text-ink-400 hover:text-rose-400 hover:bg-rose-950/50 transition-colors cursor-pointer"
                          title="Delete chat"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            // EXPANDED MODE ITEM
            return (
              <div
                key={conv.id}
                onClick={() => {
                  onSelectConv(conv.id);
                  handleMobileClose();
                }}
                className={`group relative flex items-center justify-between h-9 px-2.5 rounded-lg text-xs cursor-pointer transition-all duration-200 ${
                  isActive 
                    ? 'bg-[var(--hover)] text-ink-900 dark:text-ink-50 font-medium shadow-2xs' 
                    : 'text-ink-700 dark:text-ink-300 hover:bg-[var(--hover)] hover:text-ink-900 dark:hover:text-ink-50 border border-transparent'
                }`}
                title={conv.title}
              >
                {isActive && (
                  <div className="absolute left-0 inset-y-2 w-[3px] rounded-r-full bg-blue-500" />
                )}

                <div className="flex items-center space-x-2.5 min-w-0 pr-1 pl-0.5">
                  <MessageSquare 
                    size={14} 
                    className={`shrink-0 transition-colors ${
                      isActive 
                        ? 'text-blue-600 dark:text-blue-400' 
                        : 'text-ink-400 dark:text-ink-500 group-hover:text-ink-600 dark:group-hover:text-ink-300'
                    }`} 
                  />
                  <span className="truncate text-[13px] leading-tight">
                    {conv.title || 'New Chat'}
                  </span>
                </div>

                {conversations.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(conv.id);
                    }}
                    className="w-5.5 h-5.5 flex items-center justify-center rounded-md text-ink-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all shrink-0 cursor-pointer"
                    title="Delete chat"
                  >
                    <Trash2 size={11.5} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Settings */}
        <div className="p-2 pt-1.5 border-t border-[var(--border)] space-y-0.5 shrink-0">

          {/* Signed-in user */}
          {user && (
            <div className={`flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[var(--soft)]/60 border border-[var(--border)] mb-1 ${isCollapsed ? 'justify-center px-0' : ''}`}>
              <button
                type="button"
                onClick={isCollapsed ? onLogout : undefined}
                className={`w-6 h-6 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 ${isCollapsed ? 'cursor-pointer hover:bg-blue-700' : 'cursor-default'}`}
                title={isCollapsed ? `Log out ${user.name}` : ''}
              >
                {(user.name || user.email || '?').trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()}
              </button>
              {!isCollapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold text-ink-800 dark:text-ink-100 truncate leading-tight">{user.name}</p>
                    <p className="text-[9.5px] text-ink-500 dark:text-ink-400 truncate">{user.email}</p>
                  </div>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="p-1 rounded-md text-ink-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                      title="Log out"
                    >
                      <LogOut size={13} />
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          
          {/* API Key Status Item */}
          <div className="relative group flex justify-center">
            <button
              onClick={onOpenApiKeyModal}
              className={`h-8.5 flex items-center justify-between px-2.5 rounded-lg text-xs font-medium text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-50 hover:bg-[var(--hover)] transition-colors cursor-pointer ${
                isCollapsed ? 'w-9 justify-center px-0' : 'w-full'
              }`}
              title={!isCollapsed ? 'API Key Settings' : ''}
            >
              <div className="flex items-center space-x-2.5 min-w-0 relative">
                {hasApiKey ? (
                  <ShieldCheck size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Key size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                )}
                {!isCollapsed && (
                  <span className="truncate text-[12px]">
                    {hasApiKey ? 'API Key Configured' : 'Configure API Key'}
                  </span>
                )}
              </div>
              {!isCollapsed && (
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${hasApiKey ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
              )}
            </button>

            {/* Collapsed Tooltip */}
            {isCollapsed && (
              <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50 flex items-center space-x-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${hasApiKey ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{hasApiKey ? 'API Key Configured' : 'Configure API Key'}</span>
                </div>
              </div>
            )}
          </div>

          {/* Export Chat Item */}
          {onExportChat && (
            <div className="relative group flex justify-center">
              <button
                onClick={onExportChat}
                className={`h-8.5 flex items-center space-x-2.5 px-2.5 rounded-lg text-xs font-medium text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-50 hover:bg-[var(--hover)] transition-colors cursor-pointer ${
                  isCollapsed ? 'w-9 justify-center px-0' : 'w-full'
                }`}
                title={!isCollapsed ? 'Export Chat' : ''}
              >
                <Download size={15} className="text-ink-500 shrink-0" />
                {!isCollapsed && <span className="text-[12px]">Export Chat</span>}
              </button>

              {isCollapsed && (
                <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                  <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50">
                    Export Chat
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Export PDF Item */}
          {onExportPdf && (
            <div className="relative group flex justify-center">
              <button
                onClick={onExportPdf}
                className={`h-8.5 flex items-center space-x-2.5 px-2.5 rounded-lg text-xs font-medium text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-50 hover:bg-[var(--hover)] transition-colors cursor-pointer ${
                  isCollapsed ? 'w-9 justify-center px-0' : 'w-full'
                }`}
                title={!isCollapsed ? 'Export PDF' : ''}
              >
                <FileDown size={15} className="text-ink-500 shrink-0" />
                {!isCollapsed && <span className="text-[12px]">Export PDF</span>}
              </button>

              {isCollapsed && (
                <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                  <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50">
                    Export PDF
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Memory Item */}
          {onOpenMemoryModal && (
            <div className="relative group flex justify-center">
              <button
                onClick={onOpenMemoryModal}
                className={`h-8.5 flex items-center justify-between px-2.5 rounded-lg text-xs font-medium text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-50 hover:bg-[var(--hover)] transition-colors cursor-pointer ${
                  isCollapsed ? 'w-9 justify-center px-0' : 'w-full'
                }`}
                title={!isCollapsed ? 'Memory' : ''}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <Brain size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  {!isCollapsed && <span className="truncate text-[12px]">Memory</span>}
                </div>
                {!isCollapsed && memoryCount > 0 && (
                  <span className="text-[9.5px] font-mono px-1.5 py-0.2 rounded-full bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/50 shrink-0">
                    {memoryCount}
                  </span>
                )}
              </button>

              {isCollapsed && (
                <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                  <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50">
                    Memory{memoryCount ? ` (${memoryCount})` : ''}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Theme Toggle Item */}
          <div className="relative group flex justify-center">
            <button
              onClick={onToggleTheme}
              className={`h-8.5 flex items-center space-x-2.5 px-2.5 rounded-lg text-xs font-medium text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-50 hover:bg-[var(--hover)] transition-colors cursor-pointer ${
                isCollapsed ? 'w-9 justify-center px-0' : 'w-full'
              }`}
              title={!isCollapsed ? 'Toggle Theme' : ''}
            >
              {isDarkMode ? <Sun size={15} className="text-amber-500 shrink-0" /> : <Moon size={15} className="text-ink-500 shrink-0" />}
              {!isCollapsed && <span className="text-[12px]">{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>}
            </button>

            {/* Collapsed Tooltip */}
            {isCollapsed && (
              <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 hidden group-hover:flex items-center z-50 pointer-events-none animate-fade-in">
                <div className="px-2.5 py-1 rounded-lg bg-ink-900 dark:bg-ink-800 text-white text-[11px] font-medium shadow-xl whitespace-nowrap border border-ink-700/50">
                  {isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </div>
              </div>
            )}
          </div>

        </div>

      </aside>
    </>
  );
}

export default memo(Sidebar);
