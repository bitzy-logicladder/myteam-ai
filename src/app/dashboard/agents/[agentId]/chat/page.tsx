"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from "@radix-ui/react-dialog";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  status: "todo" | "done";
  priority?: "low" | "medium" | "high";
  due_date?: string;
}

interface Agent {
  id: string;
  custom_name: string;
  profile_summary?: string;
  template?: {
    capabilities?: string[];
    role?: { name: string };
    category?: { name: string };
  };
}

export default function AgentChatPage() {
  const params = useParams();
  const agentId = params.agentId;

  const [agent, setAgent] = useState<Agent | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [tasksCollapsed, setTasksCollapsed] = useState(false);

  // Dummy tasks for initial UI
  useEffect(() => {
    setTasks([
      { id: "1", title: "Prepare weekly report", status: "todo", priority: "high", due_date: "2025-11-25T12:00:00Z" },
      { id: "2", title: "Schedule Instagram posts", status: "done", priority: "medium", due_date: "2025-11-23T09:00:00Z" },
    { id: "3", title: "Prepare weekly report", status: "todo", priority: "high", due_date: "2025-11-25T12:00:00Z" },
      { id: "4", title: "Schedule Instagram posts", status: "done", priority: "medium", due_date: "2025-11-23T09:00:00Z" },
   { id: "5", title: "Prepare weekly report", status: "todo", priority: "high", due_date: "2025-11-25T12:00:00Z" },
      { id: "6", title: "Schedule Instagram posts", status: "done", priority: "medium", due_date: "2025-11-23T09:00:00Z" },
   ]);
  }, []);
const agentIdStr = Array.isArray(agentId) ? agentId[0] : agentId;
  // Fetch agent
  useEffect(() => {
    const fetchAgent = async () => {
      // Replace with real fetch
      const dummyAgent: Agent = {
        id: agentIdStr || "1",
        custom_name: "Social Media Sarah",
        profile_summary: "I excel in hashtag strategies, daily posting, lead generation, engagement, and content performance across all coding learning platforms, with a friendly and educational brand voice on Instagram.",
        template: {
          capabilities: ["Hashtag strategy", "Content scheduling", "Engagement optimization"],
          role: { name: "social_manager" },
          category: { name: "Marketing" },
        },
      };
      setAgent(dummyAgent);
      setMessages([{ id: "1", role: "assistant", content: `Hello! I'm ${dummyAgent.custom_name}. How can I help you today?` }]);
    };
    fetchAgent();
  }, [agentId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !agent) return;

    const userMessage: Message = { id: Date.now().toString(), role: "user", content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // Fake AI response
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "This is a dummy response from your AI agent based on your training and role."
      };
      await new Promise(r => setTimeout(r, 500)); // simulate delay
      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", content: "Oops, something went wrong." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTaskStatus = (taskId: string) => {
    setTasks(prev =>
      prev.map(t => t.id === taskId ? { ...t, status: t.status === "todo" ? "done" : "todo" } : t)
    );
  };

  if (!agent) return <div>Loading agent...</div>;

  const { template } = agent;

  return (
    <div className="flex h-full">
      {/* Left panel: tasks */}
      <div className={`w-1/4 border-r bg-gray-50 transition-all ${tasksCollapsed ? "w-12" : "w-64"}`}>
        <div className="flex items-center justify-between p-2 border-b">
          <h3 className={`text-lg font-semibold ${tasksCollapsed ? "hidden" : "block"}`}>Tasks</h3>
          <Button size="sm" variant="ghost" onClick={() => setTasksCollapsed(!tasksCollapsed)}>
            {tasksCollapsed ? ">" : "<"}
          </Button>
        </div>
        {!tasksCollapsed ? (
          <ScrollArea className="p-2 h-[calc(100%-3rem)] space-y-2">
            {tasks.length === 0 && <p className="text-gray-500 text-sm">You have no tasks.</p>}
            {tasks.map(task => (
              <div key={task.id} className="p-2 border rounded-md bg-white flex flex-col gap-1">
                <div className="flex justify-between items-center">
                  <span className="font-medium">{task.title}</span>
                  <input type="checkbox" checked={task.status === "done"} onChange={() => toggleTaskStatus(task.id)} />
                </div>
                <p className="text-gray-500 text-sm">{task.description || "No description"}</p>
                <p className="text-xs text-gray-400">{task.due_date ? new Date(task.due_date).toLocaleString() : ""}</p>
              </div>
            ))}
          </ScrollArea>
        ) : null}
      </div>

      {/* Right panel: chat */}
      <div className="flex-1 flex flex-col relative">
        {/* Fixed header */}
        <div className="p-4 border-b bg-white sticky top-0 z-10 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-semibold">{agent.custom_name}</h2>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="mt-1">View Description</Button>
              </DialogTrigger>
              
              <DialogContent>
                <DialogTitle>{agent.custom_name}</DialogTitle>
                
                <p>{agent.profile_summary}</p>
              </DialogContent>
            </Dialog>
          </div>
          {template?.capabilities?.length ? (
            <div className="flex flex-wrap gap-2">
              {template.capabilities.map((skill, i) => (
                <span key={i} className="px-2 py-1 bg-gray-200 rounded-full text-sm">{skill}</span>
              ))}
            </div>
          ) : null}
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4 space-y-4">
          {messages.map(msg => (
            <div key={msg.id} className={msg.role === "user" ? "text-right" : "text-left"}>
              <div className={`inline-block max-w-[80%] px-4 py-2 rounded-lg ${msg.role === "user" ? "bg-blue-600 text-white" : "bg-gray-200 text-black"}`}>
                {msg.content}
              </div>
            </div>
          ))}
        </ScrollArea>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-4 flex gap-2 border-t">
          <Input value={input} onChange={e => setInput(e.target.value)} placeholder="Type a message..." disabled={isLoading} />
          <Button type="submit" disabled={isLoading || !input.trim()}>{isLoading ? "Sending..." : "Send"}</Button>
        </form>
      </div>
    </div>
  );
}
