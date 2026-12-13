// Separate the new campus session from all existing RPG and reference saves.
import {CAMPUS_PLAY} from './edition.js';
import {NORTH_KEY} from './north-watch.js';
import {SAVE_KEY,readJSON} from '../mud-storage.js';
import {encodePortableSave} from '../rpg-save.js';
export const LEGACY_CAMPUS_SAVE_KEY=CAMPUS_PLAY?null:'ember-campus-project-v1';
export const TILED_CAMPUS_SAVE_KEY='ember-campus-r277-v1';
export const IS_TILED_CAMPUS=CAMPUS_PLAY||typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('campus')!=='legacy';
export const IS_NORTH_WATCH=IS_TILED_CAMPUS&&typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('watch')==='north';
export const CAMPUS_SAVE_KEY=IS_NORTH_WATCH?NORTH_KEY:IS_TILED_CAMPUS?TILED_CAMPUS_SAVE_KEY:LEGACY_CAMPUS_SAVE_KEY;
export function legacySaveAvailable() {try{return !!readJSON(localStorage,SAVE_KEY);}catch{return false;}}
function download(text,name) {
 const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function exportCampusSession(state) {
 download(JSON.stringify({format:'ember-campus-session',version:1,createdAt:Date.now(),state},null,2),IS_NORTH_WATCH?'ember-north-watch.json':'ember-campus-session.json');
}
export function exportLegacyCharacter() {
 let save;try{save=readJSON(localStorage,SAVE_KEY);}catch{return false;}if(!save)return false;
 download(encodePortableSave(save),'ember-campus-legacy-character.json');return true;
}
export {CAMPUS_IMPORT_FORMAT,CAMPUS_IMPORT_LIMITS,parseCampusImport} from './import-candidate.js';
