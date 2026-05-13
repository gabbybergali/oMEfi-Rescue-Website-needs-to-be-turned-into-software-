// Correct CSS module declaration
declare module '*.css' {
  const content: { [className: string]: string };
  export default content;
}

// Fix react-dom/client import
import { createRoot } from 'react-dom/client';
  import App from "./app/App.tsx";
  import "./styles/index.css";
  import { io } from 'socket.io-client';

  createRoot(document.getElementById("root")!).render(<App />);

  // Register Service Worker for offline map tile caching
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        console.log("Service Worker registered for offline map support");
      })
      .catch((error) => {
        console.log("Service Worker registration failed:", error);
      });
  }

  const socket = io();

  socket.on('connect', () => {
    console.log('Connected to server');
  });

  socket.on('disconnect', () => {
    console.log('Disconnected from server, attempting to reconnect...');
    socket.connect();
  });
