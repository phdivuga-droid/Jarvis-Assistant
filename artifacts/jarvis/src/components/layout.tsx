import { Link, useLocation } from "wouter";
import { 
  useListConversations, 
  useCreateConversation, 
  useDeleteConversation,
  useRenameConversation,
  useHealthCheck,
  getListConversationsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, MessageSquare, Trash2, Activity, BarChart2, Edit2, Check, X, Brain, Radio, Box, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useRef, useEffect } from "react";

export function Layout({ children, onLogout }: { children: React.ReactNode; onLogout: () => void }) {
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const { data: conversations = [], isLoading } = useListConversations();
  const createConversation = useCreateConversation();
  const deleteConversation = useDeleteConversation();
  const renameConversation = useRenameConversation();
  const { data: health } = useHealthCheck();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingId]);

  const handleNewConversation = () => {
    createConversation.mutate(
      { data: { title: "New Conversation" } },
      {
        onSuccess: (newConv) => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          setLocation(`/chat?id=${newConv.id}`);
        }
      }
    );
  };

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm("Delete this conversation?")) {
      deleteConversation.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          if (location.includes(`id=${id}`)) {
            setLocation("/chat");
          }
        }
      });
    }
  };

  const startEdit = (e: React.MouseEvent, conv: { id: number, title: string }) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const saveEdit = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (editingId && editTitle.trim()) {
      renameConversation.mutate(
        { id: editingId, data: { title: editTitle.trim() } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
            setEditingId(null);
          }
        }
      );
    } else {
      setEditingId(null);
    }
  };

  const cancelEdit = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingId(null);
  };

  // Parse ID from location for active state if on chat page
  const searchParams = new URLSearchParams(window.location.search);
  const activeId = location.startsWith("/chat") ? parseInt(searchParams.get("id") || "0") : null;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground scanline font-mono text-sm selection:bg-primary/30">
      
      {/* Sidebar */}
      <div className="w-64 max-md:w-[58px] flex-shrink-0 border-r border-border bg-sidebar flex flex-col z-10 relative">
        <div className="p-4 max-md:px-2 flex items-center gap-3 max-md:justify-center border-b border-border/50">
          <div className="w-3 h-3 rounded-full bg-primary jarvis-glow animate-pulse"></div>
          <span className="font-bold tracking-widest text-primary uppercase text-xs max-md:hidden">J.A.R.V.I.S. Sys</span>
        </div>

        <div className="p-3 max-md:px-2">
          <button
            onClick={handleNewConversation}
            className="w-full flex items-center justify-center gap-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 hover:border-primary/60 transition-all rounded py-2 text-xs uppercase tracking-wider jarvis-border-glow group"
            disabled={createConversation.isPending}
          >
            {createConversation.isPending ? (
              <span className="animate-pulse">Inicializando...</span>
            ) : (
              <>
                <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <span className="max-md:hidden">Novo protocolo</span>
              </>
            )}
          </button>
        </div>

        <div className="flex-1 max-md:hidden overflow-y-auto px-3 max-md:px-2 py-2 space-y-1 scrollbar-thin">
          <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-3 ml-1 mt-2">Protocolos ativos</div>
          
          {isLoading ? (
            <div className="space-y-2 px-1">
              {[1,2,3].map(i => (
                <div key={i} className="h-8 bg-white/5 animate-pulse rounded border border-white/5"></div>
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4 px-2 italic">
              Nenhum protocolo ativo. Sistema em espera.
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = activeId === conv.id;
              const isEditing = editingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={cn(
                    "group flex items-center justify-between px-3 py-2 rounded text-xs transition-all cursor-pointer border border-transparent",
                    isActive 
                      ? "bg-primary/10 text-primary-foreground border-primary/30 jarvis-border-glow" 
                      : "hover:bg-white/5 text-muted-foreground hover:text-foreground hover:border-white/10"
                  )}
                  onClick={() => !isEditing && setLocation(`/chat?id=${conv.id}`)}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 w-full" onClick={e => e.stopPropagation()}>
                      <input
                        ref={editInputRef}
                        type="text"
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') cancelEdit(e);
                        }}
                        className="bg-background border border-primary/50 text-foreground px-2 py-1 rounded w-full text-xs outline-none focus:border-primary"
                      />
                      <button onClick={saveEdit} className="text-primary hover:text-primary-foreground"><Check className="w-3 h-3"/></button>
                      <button onClick={cancelEdit} className="text-muted-foreground hover:text-foreground"><X className="w-3 h-3"/></button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 overflow-hidden">
                        <MessageSquare className={cn("w-3.5 h-3.5 flex-shrink-0", isActive ? "text-primary" : "opacity-50")} />
                        <span className="truncate">{conv.title}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => startEdit(e, conv)}
                          className="p-1 hover:text-primary transition-colors"
                          title="Renomear"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button 
                          onClick={(e) => handleDelete(e, conv.id)}
                          className="p-1 hover:text-destructive transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-3 max-md:px-2 border-t border-border/50 bg-background/50 backdrop-blur-sm space-y-2">
          <Link href="/" className={cn(
            "flex items-center gap-2 max-md:justify-center px-3 max-md:px-2 py-2 rounded text-xs transition-colors border",
            location === "/" 
              ? "bg-primary/10 text-primary border-primary/30 jarvis-border-glow" 
              : "border-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground"
          )}>
            <Radio className="w-4 h-4" />
            <span className="max-md:hidden">Console HUD</span>
          </Link>

          <Link href="/training" className={cn(
            "flex items-center gap-2 max-md:justify-center px-3 max-md:px-2 py-2 rounded text-xs transition-colors border",
            location === "/training" 
              ? "bg-primary/10 text-primary border-primary/30 jarvis-border-glow" 
              : "border-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground"
          )}>
            <Brain className="w-4 h-4" />
            <span className="max-md:hidden">Treinamento neural</span>
          </Link>

          <Link href="/insights" className={cn(
            "flex items-center gap-2 max-md:justify-center px-3 max-md:px-2 py-2 rounded text-xs transition-colors border",
            location === "/insights" 
              ? "bg-primary/10 text-primary border-primary/30" 
              : "border-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground"
          )}>
            <BarChart2 className="w-4 h-4" />
            <span className="max-md:hidden">Insights do sistema</span>
          </Link>

          <Link href="/holograms" data-testid="link-holograms" className={cn(
            "flex items-center gap-2 max-md:justify-center px-3 max-md:px-2 py-2 rounded text-xs transition-colors border",
            location === "/holograms"
              ? "bg-primary/10 text-primary border-primary/30 jarvis-border-glow"
              : "border-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground"
          )}>
            <Box className="w-4 h-4" />
            <span className="max-md:hidden">Estúdio holográfico</span>
          </Link>
          
          <div className="flex items-center justify-between px-3 max-md:px-1 py-2 text-[10px] text-muted-foreground border-t border-border/30 pt-3 max-md:hidden">
            <div className="flex items-center gap-2">
              <Activity className="w-3 h-3" />
              <span>Status</span>
            </div>
            <div className="flex items-center gap-1.5">
              {health?.status === 'ok' ? (
                <>
                  <div className="w-1.5 h-1.5 rounded-full bg-primary jarvis-glow"></div>
                  <span className="text-primary uppercase">Ótimo</span>
                </>
              ) : (
                <>
                  <div className="w-1.5 h-1.5 rounded-full bg-destructive"></div>
                  <span className="text-destructive uppercase">Offline</span>
                </>
              )}
            </div>
          </div>
          <button onClick={onLogout} className="flex w-full items-center gap-2 px-3 max-md:justify-center max-md:px-2 py-2 rounded text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Encerrar sessão">
            <LogOut className="w-4 h-4" />
            <span className="max-md:hidden">Sair</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative z-0">
        {/* Subtle grid background */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.03]" 
             style={{ backgroundImage: 'linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)', backgroundSize: '40px 40px' }}>
        </div>
        
        <main className="flex-1 overflow-y-auto relative z-10">
          {children}
        </main>
      </div>
    </div>
  );
}
