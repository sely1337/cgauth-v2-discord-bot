import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const commandsDir = path.dirname(fileURLToPath(import.meta.url));

// Bu klasördeki her dosya bir komuttur ve `data` (SlashCommandBuilder) ile `execute` dışa aktarır.
export async function loadCommands() {
  const commands = new Map();
  for (const file of (await readdir(commandsDir)).sort()) {
    if (!file.endsWith('.js') || file === 'index.js') continue;
    const command = (await import(pathToFileURL(path.join(commandsDir, file)).href)).default;
    // yardımcı dosyalar (shared.js vb.) komut değildir
    if (!command?.data) continue;
    commands.set(command.data.name, command);
  }
  return commands;
}
