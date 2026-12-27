import koffi from 'koffi';
let read:((key:number)=>number)|undefined;
/** Only inspect left-button/Esc state during an explicit layout gesture. */
export function cloneFramePointerButtons(){
 if(!read){if(process.platform!=='win32')throw Error('Windows is required');read=koffi.load('user32.dll').func('short __stdcall GetAsyncKeyState(int key)') as (key:number)=>number;}
 return {down:(read(1)&0x8000)!==0,escape:(read(0x1B)&0x8000)!==0};
}
