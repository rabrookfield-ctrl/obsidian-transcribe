# Obsidian Transcribe

Talk through an idea while it’s fresh. Obsidian Transcribe puts a written version in your note, with the original audio right above it so you can listen back.

## From speech to prose

1. **Transcribe the audio.** The plugin sends a recording to OpenAI for speech recognition. When the model returns confidence scores, the plugin marks the parts it heard less clearly.
2. **Review the wording.** A second OpenAI request sends the marked transcript and your editing instructions. By default, the model looks for obvious transcription errors and turns the result into written prose.

The second pass sees the text, not the audio. It can misinterpret a name, a number, or even the point of a sentence. Use the embedded recording to check anything important.

### A sample edit

> **Spoken** — “I was going to, um, call Mara on Thursday. Actually, Friday morning, before the train leaves.”
>
> **Written** — “I was going to call Mara on Friday morning before the train leaves.”

This is an illustration. How closely the text follows your speech depends on the model and the **Refine prompt**. For a lighter edit, try the following.

> Keep my wording, contractions, and tone. Add punctuation and paragraph breaks. Remove filler words only when they interrupt the sentence. Keep uncertainty in what I say, and don’t add details.

## Install

You’ll need Obsidian 1.5.0 or later and your own OpenAI API key. Both passes use the OpenAI API and may incur charges.

1. [Download the project ZIP](https://github.com/rabrookfield-ctrl/obsidian-transcribe/archive/refs/heads/main.zip) and unzip it.
2. Create `.obsidian/plugins/obsidian-transcribe/` inside your vault. Copy **only** `main.js`, `manifest.json`, and `styles.css` from the unzipped folder into it.
3. Reload Obsidian. Under **Settings → Community plugins**, enable **Obsidian Transcribe**.
4. In **Settings → Obsidian Transcribe**, enter your key in **API Key**. You can change the transcription model, refinement model, and editing prompt here.

## Use it

- **Record a new thought.** Open a note, place the cursor, and select the microphone on the ribbon. Recording starts immediately once microphone access is granted. Use **Pause** or **Resume** as needed. Select **Stop & Transcribe** to save the recording and start processing.
- **Use an existing recording.** Right-click an audio file in the vault’s file explorer and choose **Transcribe with OpenAI**. This appends the result to the active note.

The plugin inserts a timestamp, an audio embed, and the edited text. Keep the destination note open until processing finishes. If no Markdown note is active, the plugin creates one in `Transcripts/`. New recordings go in `Recordings/` by default.

The default recording limit is two hours. You can adjust **Max recording seconds** in settings. The plugin can split long in-app recordings into batches. Existing files go in one request and must be 25 MiB or smaller.

## Privacy

The plugin sends the audio and its filename to OpenAI, followed by the transcript and your refinement prompt. It does not send the surrounding note. Only transcribe recordings you have permission to share.

Obsidian saves the API key in the plugin’s local `data.json` file in plain text. Keep that file out of shared folders, vault exports, and version control. If you sync plugin settings, check where that file goes. **Store debug artifacts next to audio** is off by default. Enabling it saves additional copies of transcript text, the prompt, and request details in your vault.

## Build from source

With Node.js and npm installed, run these commands from the project root.

```sh
npm install
npm run build
```

Use `npm run dev` to rebuild as you edit. Copy the three installation files listed above into a test vault to try the plugin.

## License

See [LICENSE](LICENSE) for the original copyright notice and permission terms.
