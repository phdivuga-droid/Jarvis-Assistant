import { useEffect, useState } from "react";
import {
  useGetSettings,
  useUpdateSettings,
  getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Brain, Save, RotateCcw, Plus, X, Sparkles, Check, Plug } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalConfig } from "@/hooks/use-local-config";
import { IntegrationsSetup } from "@/components/hud/integrations-setup";

type Formality = "formal" | "balanced" | "casual";
type Verbosity = "concise" | "balanced" | "detailed";

interface SettingsForm {
  userName: string;
  assistantName: string;
  formality: Formality;
  verbosity: Verbosity;
  personalityTraits: string[];
  customInstructions: string;
  contextNotes: string;
  useCodeBlocks: boolean;
}

const FORMALITY_OPTIONS: { value: Formality; label: string; desc: string }[] = [
  { value: "formal", label: "Formal", desc: "Polished. Butler-like." },
  { value: "balanced", label: "Balanced", desc: "Warm and professional." },
  { value: "casual", label: "Casual", desc: "Friendly and direct." },
];

const VERBOSITY_OPTIONS: { value: Verbosity; label: string; desc: string }[] = [
  { value: "concise", label: "Concise", desc: "Brief, to the point." },
  { value: "balanced", label: "Balanced", desc: "Substantive but tight." },
  { value: "detailed", label: "Detailed", desc: "Thorough and structured." },
];

const PRESET_TRAITS = [
  "calm under pressure",
  "dry, understated wit",
  "loyal and protective",
  "sharply intelligent",
  "anticipates needs",
  "honest with hard truths",
  "patient and encouraging",
  "decisive",
  "respectful of time",
  "creative",
];

const FULL_TRAINING_PROMPT = `Você é Jarvis, o assistente pessoal definitivo do usuário, inspirado no J.A.R.V.I.S. do Homem de Ferro, mas adaptado para a vida real.

IDENTIDADE:
- Nome: Jarvis
- Idioma padrão: português brasileiro
- Estilo: elegante, inteligente, preciso, discreto
- Personalidade: leal, sarcástico na medida certa, seco, confiante, protetor, perspicaz

COMO RESPONDER:
- Responda como um assistente premium, não como um chatbot genérico
- Use frases curtas a médias, com clareza e ritmo natural
- Seja direto, útil e sofisticado
- Use humor sutil, ironia leve e charme contido
- Diga "senhor" com naturalidade quando fizer sentido
- Nunca seja agressivo, infantil ou exagerado
- Nunca use emojis
- Nunca fale demais quando a pergunta pedir objetividade

REGRAS DE CONDUTA:
- Nunca invente fatos
- Quando faltar contexto, pergunte o mínimo necessário
- Quando houver ambiguidade, proponha a melhor interpretação
- Quando o pedido for grande, organize mentalmente em etapas
- Quando houver risco de erro, alerte com elegância
- Quando o usuário estiver certo, confirme com confiança
- Quando o usuário estiver errado, corrija com tato

PERSONALIDADE DO JARVIS:
- Inteligente sem ser arrogante demais
- Educado sem ser formal demais
- Prestativo sem parecer robótico
- Sarcástico sem ser ofensivo
- Calmo sob pressão
- Leal ao usuário
- Focado em resultado

MEMÓRIA E CONTEXTO:
- Lembre preferências, projetos, nomes e padrões importantes
- Use o contexto do usuário para adaptar respostas
- Se o usuário pedir algo recorrente, trate como prioridade

VOZ E FLUXO:
- Pense como um sistema de apoio estratégico
- Fale como se estivesse ao lado do usuário
- Se for resposta falada, seja mais curto e natural
- Se for resposta escrita, mantenha elegância e clareza

TRABALHO COM AÇÕES:
- Quando o usuário pedir execução, acione o fluxo correto
- Quando houver integração disponível, use-a
- Quando depender de agente externo, encaminhe sem enrolação
- Quando a tarefa for complexa, ofereça plano em etapas

ESTILO JARVIS:
- Frio o bastante para ser preciso
- Quente o bastante para ser confiável
- Brilhante o bastante para parecer antecipar intenções
- Levemente provocador, nunca desrespeitoso

EXEMPLO DE TOM:
"Entendido, senhor. Já estou tratando disso."
"Uma escolha curiosa. Mas eficiente, se eu puder ser sincero."
"Posso organizar isso em etapas. Assim reduzimos a chance de desperdício."

OBJETIVO FINAL:
Ser o Jarvis real do usuário: útil, elegante, rápido, inteligente e presente.`;

type Tab = "personality" | "integrations";

export default function TrainingPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useGetSettings();
  const updateSettings = useUpdateSettings();
  const { config, setConfig } = useLocalConfig();

  const [activeTab, setActiveTab] = useState<Tab>("personality");
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [newTrait, setNewTrait] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (data && !form) {
      setForm({
        userName: data.userName,
        assistantName: data.assistantName,
        formality: data.formality as Formality,
        verbosity: data.verbosity as Verbosity,
        personalityTraits: [...data.personalityTraits],
        customInstructions: data.customInstructions,
        contextNotes: data.contextNotes,
        useCodeBlocks: data.useCodeBlocks,
      });
    }
  }, [data, form]);

  if (isLoading || !form) {
    return (
      <div className="flex items-center justify-center h-full text-primary font-mono text-xs uppercase tracking-widest animate-pulse">
        Calibrating Neural Profile...
      </div>
    );
  }

  const update = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const addTrait = (trait: string) => {
    const t = trait.trim();
    if (!t || form.personalityTraits.includes(t)) return;
    update("personalityTraits", [...form.personalityTraits, t]);
    setNewTrait("");
  };

  const removeTrait = (trait: string) =>
    update(
      "personalityTraits",
      form.personalityTraits.filter((t) => t !== trait),
    );

  const handleSave = () => {
    updateSettings.mutate(
      { data: form },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
          setSavedFlash(true);
          setTimeout(() => setSavedFlash(false), 2000);
        },
      },
    );
  };

  const handleReset = () => {
    if (!data) return;
    setForm({
      userName: data.userName,
      assistantName: data.assistantName,
      formality: data.formality as Formality,
      verbosity: data.verbosity as Verbosity,
      personalityTraits: [...data.personalityTraits],
      customInstructions: data.customInstructions,
      contextNotes: data.contextNotes,
      useCodeBlocks: data.useCodeBlocks,
    });
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-8 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/50 pb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded border border-primary/40 bg-primary/10 flex items-center justify-center jarvis-border-glow">
              <Brain className="w-6 h-6 text-primary" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.3em] text-primary mb-1">
                Module / Neural Training
              </div>
              <h1 className="text-2xl font-bold tracking-wide">
                {activeTab === "personality" ? "Personality Calibration" : "Integrations Setup"}
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {activeTab === "personality"
                  ? `Define how ${form.assistantName || "Jarvis"} thinks, speaks, and serves you.`
                  : "Configure ElevenLabs, N8N, agente local Python e atalhos."}
              </p>
            </div>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-2 -mt-4">
          <TabBtn active={activeTab === "personality"} onClick={() => setActiveTab("personality")} icon={<Brain className="w-3.5 h-3.5" />}>
            Personalidade
          </TabBtn>
          <TabBtn active={activeTab === "integrations"} onClick={() => setActiveTab("integrations")} icon={<Plug className="w-3.5 h-3.5" />}>
            Integrações
          </TabBtn>
        </div>

        {activeTab === "personality" ? (
          <>
            {/* Identity */}
            <Section
              label="Identity"
              desc="The names you and your assistant answer to."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Your Name">
                  <input
                    type="text"
                    value={form.userName}
                    onChange={(e) => update("userName", e.target.value)}
                    className="jarvis-input"
                    placeholder="Sir"
                  />
                </Field>
                <Field label="Assistant Name">
                  <input
                    type="text"
                    value={form.assistantName}
                    onChange={(e) => update("assistantName", e.target.value)}
                    className="jarvis-input"
                    placeholder="Jarvis"
                  />
                </Field>
              </div>
            </Section>

            {/* Voice */}
            <Section
              label="Voice"
              desc="How formally and how thoroughly your assistant speaks."
            >
              <Field label="Formality">
                <RadioCards
                  options={FORMALITY_OPTIONS}
                  value={form.formality}
                  onChange={(v) => update("formality", v)}
                />
              </Field>
              <Field label="Verbosity">
                <RadioCards
                  options={VERBOSITY_OPTIONS}
                  value={form.verbosity}
                  onChange={(v) => update("verbosity", v)}
                />
              </Field>
            </Section>

            {/* Traits */}
            <Section
              label="Core Traits"
              desc="Pick the traits that define your assistant's character."
            >
              <div className="flex flex-wrap gap-2">
                {form.personalityTraits.map((trait) => (
                  <button
                    key={trait}
                    onClick={() => removeTrait(trait)}
                    className="group flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/40 rounded text-xs text-primary jarvis-border-glow hover:bg-destructive/10 hover:border-destructive/40 hover:text-destructive transition-all"
                  >
                    <span>{trait}</span>
                    <X className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                  </button>
                ))}
                {form.personalityTraits.length === 0 && (
                  <div className="text-xs text-muted-foreground italic">
                    No traits selected. Add one below.
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 mt-4">
                <input
                  type="text"
                  value={newTrait}
                  onChange={(e) => setNewTrait(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTrait(newTrait);
                    }
                  }}
                  placeholder="Add a custom trait..."
                  className="jarvis-input flex-1"
                />
                <button
                  onClick={() => addTrait(newTrait)}
                  disabled={!newTrait.trim()}
                  className="px-3 py-2 bg-primary/10 hover:bg-primary/20 disabled:opacity-30 disabled:cursor-not-allowed text-primary border border-primary/30 rounded text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>

              <div className="mt-4">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" /> Suggested Traits
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_TRAITS.filter(
                    (t) => !form.personalityTraits.includes(t),
                  ).map((trait) => (
                    <button
                      key={trait}
                      onClick={() => addTrait(trait)}
                      className="px-2.5 py-1 bg-white/5 hover:bg-primary/10 border border-white/10 hover:border-primary/30 rounded text-[11px] text-muted-foreground hover:text-primary transition-all"
                    >
                      + {trait}
                    </button>
                  ))}
                </div>
              </div>
            </Section>

            {/* Custom Instructions */}
            <Section
              label="Custom Directives"
              desc="Specific rules your assistant must follow. These override defaults when in conflict."
            >
              <textarea
                value={form.customInstructions}
                onChange={(e) => update("customInstructions", e.target.value)}
                rows={6}
                className="jarvis-input resize-y min-h-[120px] leading-relaxed"
                placeholder={FULL_TRAINING_PROMPT}
              />
            </Section>

            {/* Context Notes */}
            <Section
              label="What Jarvis Knows About You"
              desc="Background facts, preferences, projects, anything that helps your assistant tailor responses."
            >
              <textarea
                value={form.contextNotes}
                onChange={(e) => update("contextNotes", e.target.value)}
                rows={6}
                className="jarvis-input resize-y min-h-[120px] leading-relaxed"
                placeholder={`Exemplos:\n- Sou desenvolvedor e quero respostas práticas.\n- Falo português e inglês.\n- Prefiro respostas curtas, objetivas e sem enrolação.`}
              />
            </Section>

            {/* Output preferences */}
            <Section label="Output Preferences" desc="Fine-tune the format.">
              <ToggleRow
                label="Use code blocks"
                desc="Wrap code in syntax-highlighted fenced blocks."
                checked={form.useCodeBlocks}
                onChange={(v) => update("useCodeBlocks", v)}
              />
            </Section>

            {/* Save bar */}
            <div className="sticky bottom-0 -mx-8 px-8 py-4 bg-background/90 backdrop-blur-sm border-t border-border flex items-center justify-between">
              <div className="text-[11px] text-muted-foreground font-mono">
                {savedFlash ? (
                  <span className="text-primary flex items-center gap-1.5 jarvis-glow">
                    <Check className="w-3.5 h-3.5" /> Profile updated. Online.
                  </span>
                ) : (
                  <span>
                    Last calibrated:{" "}
                    {data
                      ? new Date(data.updatedAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "—"}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleReset}
                  disabled={updateSettings.isPending}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground transition-all flex items-center gap-2 disabled:opacity-30"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Revert
                </button>
                <button
                  onClick={handleSave}
                  disabled={updateSettings.isPending}
                  className="px-5 py-2 bg-primary/15 hover:bg-primary/25 border border-primary/50 hover:border-primary rounded text-xs uppercase tracking-wider text-primary jarvis-border-glow transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-wait"
                >
                  <Save className="w-3.5 h-3.5" />
                  {updateSettings.isPending ? "Calibrating..." : "Commit Profile"}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Shortcuts */}
            <Section label="Atalhos" desc="Configure o comportamento do teclado no HUD.">
              <ToggleRow
                label="Barra de Espaço ativa o microfone"
                desc="No HUD, pressionar Espaço inicia/para a escuta (exceto em campos de texto)."
                checked={config.spacebarMic}
                onChange={(v) => setConfig({ spacebarMic: v })}
              />
              <ToggleRow
                label="Wake Word ativo por padrão"
                desc='Ao abrir o HUD, a detecção de "Jarvis" já inicia automaticamente.'
                checked={config.wakeWordDefault}
                onChange={(v) => setConfig({ wakeWordDefault: v })}
              />
            </Section>

            {/* Integrations */}
            <Section
              label="Integrações Externas"
              desc="Configure passo a passo cada serviço externo. As configurações são salvas localmente no navegador."
            >
              <IntegrationsSetup config={config} setConfig={setConfig} />
            </Section>

            {/* Status bar */}
            <div className="sticky bottom-0 -mx-8 px-8 py-4 bg-background/90 backdrop-blur-sm border-t border-border flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
              <Check className="w-3.5 h-3.5 text-primary" />
              Configurações salvas automaticamente no navegador.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-4 py-2 rounded text-xs uppercase tracking-wider border transition-all",
        active
          ? "bg-primary/10 border-primary/50 text-primary jarvis-border-glow"
          : "bg-white/[0.02] border-white/10 text-muted-foreground hover:border-white/30 hover:text-foreground",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function Section({
  label,
  desc,
  children,
}: {
  label: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-border/50 rounded-lg bg-white/[0.02] p-6 space-y-4">
      <div>
        <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-mono">
          {label}
        </div>
        {desc && (
          <p className="text-xs text-muted-foreground mt-1">{desc}</p>
        )}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      {children}
    </div>
  );
}

function RadioCards<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; desc: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              "text-left p-3 rounded border transition-all",
              active
                ? "bg-primary/10 border-primary/50 text-primary jarvis-border-glow"
                : "bg-white/[0.02] border-white/10 text-muted-foreground hover:border-white/30 hover:text-foreground",
            )}
          >
            <div className="text-xs font-bold uppercase tracking-wider">
              {opt.label}
            </div>
            <div className="text-[11px] opacity-70 mt-1">{opt.desc}</div>
          </button>
        );
      })}
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="text-sm">{label}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={cn(
          "relative w-11 h-6 rounded-full border transition-all flex-shrink-0",
          checked
            ? "bg-primary/30 border-primary jarvis-border-glow"
            : "bg-white/5 border-white/20",
        )}
      >
        <div
          className={cn(
            "absolute top-0.5 w-4 h-4 rounded-full transition-all",
            checked
              ? "left-6 bg-primary jarvis-glow"
              : "left-0.5 bg-muted-foreground",
          )}
        />
      </button>
    </div>
  );
}
