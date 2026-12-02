import { useState } from 'react';
import './trip-assistant.css';

export function TripAssistant() {
  const [open, setOpen] = useState(true);
  const [message, setMessage] = useState('');
  const [attempted, setAttempted] = useState(false);
  return open ? (
    <aside className="trip-assistant" aria-label="Trip Assistant">
      <header>
        <div>
          <strong>Trip Assistant</strong>
          <small>AI not connected yet</small>
        </div>
        <button aria-label="Minimize Trip Assistant" onClick={() => setOpen(false)}>
          −
        </button>
      </header>
      <p>
        Plan your trip here when AI assistance is available. You can search Goong places and add
        activities manually now.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setAttempted(true);
        }}
      >
        <label htmlFor="trip-assistant-message">Message Trip Assistant</label>
        <textarea
          id="trip-assistant-message"
          value={message}
          maxLength={2000}
          rows={2}
          placeholder="Ask about places, timing, routes…"
          onChange={(event) => {
            setMessage(event.target.value);
            setAttempted(false);
          }}
        />
        <button type="submit" disabled={!message.trim()}>
          Send message
        </button>
      </form>
      {attempted && <p role="status">AI is not connected yet. Your message has not been sent.</p>}
    </aside>
  ) : (
    <button className="trip-assistant-launcher" onClick={() => setOpen(true)}>
      Open Trip Assistant
    </button>
  );
}
