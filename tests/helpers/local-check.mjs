import {JavaRun} from '../../server/java-run.mjs';
import {parseMessage} from '../../src/protocol.ts';

// Local family checks use the same isolated containers as the workshop tests.
export class LocalCheck extends JavaRun {
  constructor(source,onMessage,onClosed,options){
    if(options.purpose!=='progress-check')throw Error('Use the local practice endpoint.');
    super(source,message=>onMessage(parseMessage(message)),onClosed,{image:options.language==='python'?'robolab-python-check:s01':'robolab-java:s02'});
  }
}
