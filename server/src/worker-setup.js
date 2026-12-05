/* Runs before the app's modules (it is the Worker entry's first import): the bundled page files and the R2
   photo bucket stand in for the disk the app uses on a Node host. */
import { env } from 'cloudflare:workers';
import files from '../../.worker/files.js';

globalThis.KZ_FILES = files;
globalThis.KZ_MEDIA = env.MEDIA;
