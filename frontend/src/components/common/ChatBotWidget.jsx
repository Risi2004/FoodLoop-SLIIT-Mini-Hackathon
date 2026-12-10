import React, { useState } from 'react';
import { Bot, X, Send, Sparkles, CheckCircle2 } from 'lucide-react';
import './ChatBotWidget.css';

export default function ChatBotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! 👋 I am LoopBot. I can answer quick questions about how FoodLoop works.'
    }
  ]);
  const [inputVal, setInputVal] = useState('');

  const handleSend = (textToSend) => {
    const query = textToSend || inputVal;
    if (!query.trim()) return;

    const newMsgs = [...messages, { sender: 'user', text: query }];
    setMessages(newMsgs);
    setInputVal('');

    setTimeout(() => {
      let reply = "FoodLoop connects donors, receivers and volunteer drivers. Ask me about donating, volunteering or receiving food, or use the contact form below to reach the team.";
      const q = query.toLowerCase();
      if (q.includes('donate') || q.includes('food')) {
        reply = "To donate, sign up as a donor and post your surplus with its name, quantity, expiry date and pickup address. Receivers nearby can then claim it.";
      } else if (q.includes('volunteer')) {
        reply = "Volunteer drivers sign up, pick claimed donations from the list, follow the route map and mark each delivery complete. Join through the 'Join as Volunteer' button.";
      } else if (q.includes('ngo')) {
        reply = "NGOs and community kitchens sign up as receivers, browse active listings on the Find Food map and claim the quantity they need.";
      }
      setMessages([...newMsgs, { sender: 'bot', text: reply }]);
    }, 600);
  };

  return (
    <div className="chatbot-wrapper">
      {/* Floating Circular Trigger */}
      <button 
        className={`chatbot-trigger ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open AI Assistant"
      >
        {isOpen ? <X size={24} /> : <Bot size={26} />}
        <span className="chatbot-pulse-ring"></span>
      </button>

      {/* Chat Popup Box */}
      {isOpen && (
        <div className="chatbot-dialog">
          <div className="chatbot-header">
            <div className="chatbot-header-info">
              <div className="bot-avatar">
                <Bot size={20} />
              </div>
              <div>
                <h4>FoodLoop AI Assistant</h4>
                <div className="bot-status-indicator">
                  <span className="online-dot"></span>
                  <span>Quick answers</span>
                </div>
              </div>
            </div>
            <button className="bot-close-btn" onClick={() => setIsOpen(false)}>
              <X size={18} />
            </button>
          </div>

          <div className="chatbot-body">
            {messages.map((msg, idx) => (
              <div key={idx} className={`chat-message ${msg.sender}`}>
                {msg.sender === 'bot' && (
                  <div className="bot-msg-icon">
                    <Sparkles size={14} />
                  </div>
                )}
                <div className="chat-bubble">
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Quick suggestions */}
          <div className="chatbot-quick-chips">
            <button onClick={() => handleSend("How do I donate food?")}>🍲 Donate Food</button>
            <button onClick={() => handleSend("How do I volunteer?")}>🚲 Volunteer</button>
            <button onClick={() => handleSend("Join as NGO")}>🏢 NGO Register</button>
          </div>

          {/* Chat Input */}
          <form 
            className="chatbot-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input 
              type="text" 
              placeholder="Ask about FoodLoop..." 
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
            />
            <button type="submit" className="chat-send-btn">
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
