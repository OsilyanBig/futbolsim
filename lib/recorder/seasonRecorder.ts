import { detectRecorderSupport } from "./videoRecorder";

export interface SeasonVideo {blob:Blob;extension:string;release:()=>Promise<void>}
/** Stream encoded chunks to a local private file so a full league season does not accumulate in JS memory. */
export class SeasonRecorder {
  private rec?:MediaRecorder;
  private stream?:MediaStream;
  private writer?:FileSystemWritableFileStream;
  private directory?:FileSystemDirectoryHandle;
  private file?:FileSystemFileHandle;
  private filename="futbolsim-"+crypto.randomUUID();
  private done?:Promise<void>;
  private writes=Promise.resolve();
  private chunks:Blob[]=[];
  private error?:Error;
  private buffered=0;
  private onError:(error:Error)=>void=()=>{};
  async prepare(matches:number,onError:(e:Error)=>void) {
    this.onError=onError;
    const support=detectRecorderSupport();
    if(!support.supported)throw new Error(support.reason);
    const estimated=matches*12*550_000;
    try{
      this.directory=await navigator.storage.getDirectory();
      const available=await navigator.storage.estimate();
      if(available.quota && available.quota-(available.usage??0)<estimated)throw new Error("Yetersiz alan");
      this.file=await this.directory.getFileHandle(this.filename,{create:true});
      this.writer=await this.file.createWritable();
    }catch{
      await this.remove();
      if(estimated>120_000_000)throw new Error("Bu sezon için yeterli yerel kayıt alanı yok. Tarayıcıda alan açın veya kayıtsız oynatın.");
    }
  }
  start(canvas:HTMLCanvasElement,audio:MediaStream|null) {
    this.stream=canvas.captureStream(30);
    const support=detectRecorderSupport();
    const tracks=[...this.stream.getVideoTracks(),...(audio?.getAudioTracks()??[])];
    const rec=this.rec=new MediaRecorder(new MediaStream(tracks),{...(support.mimeType?{mimeType:support.mimeType}:{}),videoBitsPerSecond:4_000_000,audioBitsPerSecond:96_000});
    const fail=(message:string)=>{
      if(!this.error){this.error=new Error(message);this.onError(this.error);}
    };
    rec.ondataavailable=event=>{
      const chunk=event.data;
      if(!chunk.size || this.error)return;
      this.buffered+=chunk.size;
      if(this.buffered>160_000_000){fail("Yerel kayıt belleği doldu.");return;}
      if(this.writer){
        this.writes=this.writes.then(async()=>{if(!this.error)await this.writer!.write(chunk);this.buffered-=chunk.size;}).catch(()=>fail("Video tarayıcı depolamasına yazılamadı."));
      }else this.chunks.push(chunk);
    };
    rec.onerror=()=>fail("Tarayıcı video kaydını sürdüremedi.");
    this.done=new Promise(r=>{rec.onstop=()=>r();});
    rec.start(1000);
    this.started=true;
  }
  private async remove() {
    if(this.directory)await this.directory.removeEntry(this.filename).catch(()=>{});
  }
  async stop(keep:boolean):Promise<SeasonVideo|null> {
    const rec=this.rec;
    try{
      if(rec && rec.state!=="inactive")rec.stop();
      if(rec && this.done && rec.state==="inactive" && this.started)await this.done;
      await this.writes;
      if(this.writer){if(keep && !this.error)await this.writer.close();else await this.writer.abort();}
      if(this.error)throw this.error;
      if(!keep || !rec){await this.remove();return null;}
      const type=rec.mimeType.split(";")[0];
      const blob=this.file && this.writer ? await this.file.getFile():new Blob(this.chunks,{type});
      if(!blob.size)throw new Error("Video üretilemedi.");
      return {blob,extension:type.includes("mp4")?"mp4":"webm",release:()=>this.remove()};
    }catch(error){await this.remove();throw error;}
    finally{this.stream?.getTracks().forEach(t=>t.stop());this.chunks=[];this.writer=undefined;this.rec=undefined;}
  }
  private started=false;
}
