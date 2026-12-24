import { io, Socket } from 'socket.io-client';
import { api, apiUrl } from './api';

/** Opens the live connection. The returned function closes it. */
export function connectLive(listen: (socket: Socket) => void): () => void {
  const socket = io(`${apiUrl}/kanban`, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
    // Two parts of the page can each have one, and closing one must not close the other.
    forceNew: true,
  });
  let isClosed = false;
  let hasRetried = false;

  socket.on('ready', () => {
    hasRetried = false;
  });
  socket.on('disconnect', (reason) => {
    // The server refuses an expired access cookie. Loading the profile renews it, then one more try.
    if (reason === 'io server disconnect' && !hasRetried) {
      hasRetried = true;
      api.auth.me().then(
        () => !isClosed && socket.connect(),
        () => undefined,
      );
    }
  });
  listen(socket);

  return () => {
    isClosed = true;
    socket.disconnect();
  };
}
