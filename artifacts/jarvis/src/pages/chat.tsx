import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { 
  useGetConversation, 
  useSendMessage, 
  useListSuggestions,
  useCreateConversation,
  getGetConversationQueryKey,
  getListConversationsQueryKey,
  getGetStatsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Send, Terminal, Sparkles, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ChatPage() {
  const [location, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const activeId = searchParams.get("id") ? parseInt(searchParams.get("id")!) : null;
  
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { data: conversation, isLoading: isConvLoading } = useGetConversation(activeId || 0, {
    query: { enabled: !!activeId, queryKey: getGetConversationQueryKey(activeId || 0) }
  });
  
  const { data: suggestions = [] } = useListSuggestions();
  const createConversation = useCreateConversation();
  const sendMessage = useSendMessage();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages, sendMessage.isPending]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [activeId]);

  const handleSend = async (content: string) => {
    if (!content.trim()) return;
    
    let targetId = activeId;
    
    // If no active conversation, create one first
    if (!targetId) {
      try {
        const newConv = await createConversation.mutateAsync({ 
          data: { title: content.substring(0, 30) + (content.length > 30 ? "..." : "") } 
        });
        targetId = newConv.id;
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        // Update URL without full reload to maintain focus/state
        window.history.replaceState(null, "", `/?id=${targetId}`);
        // We need to wait for the next render for the hook to pick up the new ID, 
        // but we can proceed with sending the message using the new targetId
      } catch (err) {
        console.error("Failed to create protocol", err);
        return;
      }
    }

    setInput("");
    
    // Optimistic update could go here, but simple invalidate is safer
    sendMessage.mutate(
      { id: targetId, data: { content } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(targetId!) });
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        }
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const hasMessages = conversation?.messages && conversation.messages.length > 0;

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto w-full relative">
      
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scrollbar-thin">
        {!activeId || (!isConvLoading && !hasMessages) ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto opacity-0 animate-in fade-in zoom-in duration-700">
            <div className="w-24 h-24 rounded-full border border-primary/30 flex items-center justify-center mb-8 relative">
              <div className="absolute inset-0 rounded-full border border-primary/20 animate-ping"></div>
              <div className="w-12 h-12 bg-primary/20 rounded-full jarvis-glow animate-pulse"></div>
              <Terminal className="w-8 h-8 text-primary absolute" />
            </div>
            
            <h1 className="text-3xl font-light tracking-widest text-primary uppercase mb-2">J.A.R.V.I.S.</h1>
            <p className="text-muted-foreground tracking-widest uppercase text-xs mb-12">Just A Rather Very Intelligent System</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              {suggestions.slice(0, 4).map((sugg) => (
                <button
                  key={sugg.id}
                  onClick={() => handleSend(sugg.prompt)}
                  className="p-4 border border-primary/20 rounded-lg bg-background/50 hover:bg-primary/5 hover:border-primary/50 transition-all text-left group jarvis-border-glow"
                >
                  <div className="text-xs uppercase tracking-wider text-primary mb-2 flex items-center gap-2">
                    <Sparkles className="w-3 h-3" />
                    {sugg.category}
                  </div>
                  <div className="text-sm text-foreground/80 group-hover:text-foreground">{sugg.title}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 pb-20">
            {conversation?.messages.map((msg, i) => {
              const isUser = msg.role === 'user';
              return (
                <div 
                  key={msg.id} 
                  className={cn(
                    "flex flex-col max-w-[85%] animate-in fade-in slide-in-from-bottom-2 duration-300",
                    isUser ? "ml-auto items-end" : "mr-auto items-start"
                  )}
                  style={{ animationDelay: `${Math.min(i * 50, 500)}ms` }}
                >
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 ml-1 flex items-center gap-2">
                    {isUser ? 'User' : 'J.A.R.V.I.S.'}
                    {!isUser && <div className="w-1 h-1 rounded-full bg-primary jarvis-glow"></div>}
                  </div>
                  <div className={cn(
                    "px-4 py-3 rounded-lg text-sm leading-relaxed whitespace-pre-wrap font-sans",
                    isUser 
                      ? "bg-primary/10 border border-primary/30 text-primary-foreground rounded-tr-none jarvis-border-glow" 
                      : "bg-secondary border border-secondary-border text-secondary-foreground rounded-tl-none"
                  )}>
                    {msg.content}
                  </div>
                </div>
              );
            })}
            
            {sendMessage.isPending && (
              <div className="flex flex-col max-w-[85%] mr-auto items-start animate-in fade-in duration-300">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 ml-1 flex items-center gap-2">
                  J.A.R.V.I.S. <div className="w-1 h-1 rounded-full bg-primary jarvis-glow"></div>
                </div>
                <div className="px-5 py-4 rounded-lg bg-secondary border border-secondary-border rounded-tl-none flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot"></div>
                </div>
              </div>
            )}
            
            {sendMessage.isError && (
              <div className="flex items-center gap-2 text-destructive text-xs mt-2 justify-center p-3 border border-destructive/30 bg-destructive/10 rounded">
                <AlertCircle className="w-4 h-4" />
                <span>System Error: Communication protocol failed. Please try again.</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-border/50 bg-background/80 backdrop-blur-md sticky bottom-0 z-20">
        <div className="max-w-3xl mx-auto relative flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter command directive..."
              className="w-full bg-black/40 border border-primary/30 rounded-lg pl-4 pr-12 py-3 min-h-[50px] max-h-32 text-sm resize-none focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all font-sans text-foreground placeholder:text-muted-foreground/50 scrollbar-thin"
              rows={1}
            />
            <div className="absolute right-3 top-3 pointer-events-none opacity-30 text-primary">
              <Terminal className="w-5 h-5" />
            </div>
          </div>
          
          <button
            onClick={() => handleSend(input)}
            disabled={!input.trim() || sendMessage.isPending}
            className="h-[50px] px-4 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/50 rounded-lg flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed jarvis-border-glow group"
          >
            <Send className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
          </button>
        </div>
        <div className="text-center mt-2">
          <span className="text-[10px] text-muted-foreground tracking-widest uppercase opacity-50">Secure Channel Established</span>
        </div>
      </div>
    </div>
  );
}
