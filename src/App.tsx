/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import { 
  Upload, 
  Sparkles, 
  MessageSquare, 
  Trash2, 
  Image as ImageIcon, 
  Send, 
  Loader2,
  ChevronRight,
  Home,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---

interface Message {
  role: 'user' | 'model';
  text: string;
}

interface AnalysisResult {
  summary: string;
  suggestions: string[];
  clutterLevel: 'Low' | 'Medium' | 'High';
}

// --- AI Service ---

const MODEL_NAME = "gemini-3.1-pro-preview";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

async function analyzeRoomImage(base64Image: string, mimeType: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Image.split(',')[1],
            },
          },
          {
            text: "Analyze this room photo for organization and decluttering. Provide a detailed summary of the current state, identify specific areas of clutter, and offer at least 5 actionable organization suggestions. Format the response in Markdown.",
          },
        ],
      },
    ],
  });
  return response.text || "I couldn't analyze the image. Please try again.";
}

// --- Components ---

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError("Please upload an image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      setImage(base64);
      setAnalysis(null);
      setError(null);
      
      setIsAnalyzing(true);
      try {
        const result = await analyzeRoomImage(base64, file.type);
        setAnalysis(result);
      } catch (err) {
        console.error(err);
        setError("Failed to analyze image. Please check your API key or try again.");
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const chatSessionRef = useRef<any>(null);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isChatting) return;

    const userMsg: Message = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    const currentInput = input;
    setInput("");
    setIsChatting(true);

    try {
      if (!chatSessionRef.current) {
        chatSessionRef.current = ai.chats.create({
          model: MODEL_NAME,
          config: {
            systemInstruction: "You are an expert home organizer and decluttering specialist. You help users organize their spaces, suggest storage solutions, and provide tips for maintaining a tidy home. Be encouraging, practical, and clear.",
          },
        });
      }

      const response = await chatSessionRef.current.sendMessage({ message: currentInput });
      setMessages(prev => [...prev, { role: 'model', text: response.text || "I'm sorry, I couldn't process that request." }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'model', text: "Sorry, I encountered an error. Please try again." }]);
      // Reset session on error to allow recovery
      chatSessionRef.current = null;
    } finally {
      setIsChatting(false);
    }
  };

  const reset = () => {
    setImage(null);
    setAnalysis(null);
    setMessages([]);
    setError(null);
    chatSessionRef.current = null;
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans selection:bg-emerald-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-black/5">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white">
              <Sparkles size={18} />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">RoomRevive AI</h1>
          </div>
          <nav className="flex items-center gap-6 text-sm font-medium text-black/60">
            <button onClick={reset} className="hover:text-black transition-colors">New Session</button>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12">
        <AnimatePresence mode="wait">
          {!image ? (
            /* Hero & Upload Section */
            <motion.section
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center text-center space-y-8 py-12"
            >
              <div className="space-y-4 max-w-2xl">
                <h2 className="text-5xl font-light tracking-tight leading-tight">
                  Your space, <span className="italic text-emerald-600">reimagined</span>.
                </h2>
                <p className="text-lg text-black/50 leading-relaxed">
                  Upload a photo of any room and let AI identify clutter, suggest storage solutions, and help you create a more organized home.
                </p>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="w-full max-w-xl aspect-video bg-white rounded-3xl border-2 border-dashed border-black/10 hover:border-emerald-500/50 hover:bg-emerald-50/30 transition-all cursor-pointer flex flex-col items-center justify-center group relative overflow-hidden"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />
                <div className="p-4 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:scale-110 transition-transform">
                  <Upload size={32} />
                </div>
                <div className="mt-4 text-center">
                  <p className="font-medium">Click or drag photo here</p>
                  <p className="text-sm text-black/40">Supports JPG, PNG, WebP</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl mt-12">
                {[
                  { icon: ImageIcon, title: "Visual Analysis", desc: "Identify clutter patterns instantly" },
                  { icon: CheckCircle2, title: "Actionable Steps", desc: "Get specific, practical advice" },
                  { icon: MessageSquare, title: "Expert Chat", desc: "Ask follow-up questions anytime" }
                ].map((feature, i) => (
                  <div key={i} className="bg-white p-6 rounded-2xl border border-black/5 text-left space-y-3">
                    <feature.icon className="text-emerald-600" size={20} />
                    <h3 className="font-semibold">{feature.title}</h3>
                    <p className="text-sm text-black/50">{feature.desc}</p>
                  </div>
                ))}
              </div>
            </motion.section>
          ) : (
            /* Results & Interaction Section */
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8"
            >
              {/* Left Column: Image & Analysis */}
              <div className="lg:col-span-7 space-y-8">
                <div className="bg-white rounded-3xl overflow-hidden border border-black/5 shadow-sm">
                  <img
                    src={image}
                    alt="Room to organize"
                    className="w-full aspect-video object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="p-6 flex items-center justify-between border-t border-black/5">
                    <div className="flex items-center gap-2 text-sm font-medium text-black/60">
                      <Home size={16} />
                      <span>Room Analysis</span>
                    </div>
                    <button
                      onClick={reset}
                      className="text-sm text-red-500 hover:text-red-600 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 size={14} />
                      Remove
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-8 border border-black/5 shadow-sm min-h-[300px]">
                  {isAnalyzing ? (
                    <div className="h-full flex flex-col items-center justify-center space-y-4 py-12">
                      <Loader2 className="animate-spin text-emerald-600" size={32} />
                      <p className="text-black/50 animate-pulse">Analyzing your space...</p>
                    </div>
                  ) : analysis ? (
                    <div className="prose prose-emerald max-w-none">
                      <div className="flex items-center gap-2 mb-6">
                        <Sparkles className="text-emerald-600" size={20} />
                        <h3 className="text-xl font-semibold m-0">AI Suggestions</h3>
                      </div>
                      <div className="markdown-body">
                        <ReactMarkdown>{analysis}</ReactMarkdown>
                      </div>
                    </div>
                  ) : error ? (
                    <div className="flex flex-col items-center justify-center space-y-4 py-12 text-red-500">
                      <AlertCircle size={32} />
                      <p>{error}</p>
                      <button 
                        onClick={() => processFile(dataURLtoFile(image, 'room.jpg'))}
                        className="text-sm underline"
                      >
                        Try again
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Right Column: Chatbot */}
              <div className="lg:col-span-5 flex flex-col h-[calc(100vh-12rem)] sticky top-24">
                <div className="bg-white rounded-3xl border border-black/5 shadow-sm flex flex-col h-full overflow-hidden">
                  <div className="p-4 border-b border-black/5 bg-emerald-50/50 flex items-center gap-2">
                    <MessageSquare size={18} className="text-emerald-600" />
                    <h3 className="font-semibold text-sm">Organization Assistant</h3>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.length === 0 && (
                      <div className="text-center py-8 space-y-2">
                        <p className="text-sm text-black/40">Ask me anything about organizing this space!</p>
                        <div className="flex flex-wrap justify-center gap-2">
                          {["Where should I start?", "Storage ideas?", "Decluttering tips"].map((tip) => (
                            <button
                              key={tip}
                              onClick={() => {
                                setInput(tip);
                              }}
                              className="text-xs bg-black/5 hover:bg-black/10 px-3 py-1.5 rounded-full transition-colors"
                            >
                              {tip}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {messages.map((msg, i) => (
                      <div
                        key={i}
                        className={cn(
                          "max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed",
                          msg.role === 'user'
                            ? "bg-emerald-600 text-white ml-auto rounded-tr-none"
                            : "bg-black/5 text-black mr-auto rounded-tl-none"
                        )}
                      >
                        {msg.text}
                      </div>
                    ))}
                    {isChatting && (
                      <div className="bg-black/5 text-black mr-auto p-3 rounded-2xl rounded-tl-none max-w-[85%]">
                        <Loader2 size={16} className="animate-spin" />
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form onSubmit={handleSendMessage} className="p-4 border-t border-black/5 bg-white">
                    <div className="relative">
                      <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Type a message..."
                        className="w-full bg-black/5 border-none rounded-2xl px-4 py-3 pr-12 text-sm focus:ring-2 focus:ring-emerald-500/20 transition-all outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!input.trim() || isChatting}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-emerald-600 disabled:text-black/20 transition-colors"
                      >
                        <Send size={18} />
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-6 py-12 border-t border-black/5 mt-12">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-black/40">
          <p>© 2026 RoomRevive AI. Powered by Gemini 3.1 Pro.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-black transition-colors">Privacy</a>
            <a href="#" className="hover:text-black transition-colors">Terms</a>
            <a href="#" className="hover:text-black transition-colors">Help</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Helper to convert base64 back to file for retry logic
function dataURLtoFile(dataurl: string, filename: string) {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
}
