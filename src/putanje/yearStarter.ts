import {startCorrection} from './yearCorrection';
import {runtimeAsset} from '../platform/assets';
import {validateArtifact,S3_BUILD_FILE} from '../../public/s3-contract.mjs';
import {createPractice} from '../lessons/collectionSimulation';
import type {Edition} from '../lessons/IotUsPilot';
import {parts,type ThirdLesson,type ThirdTrack} from './plan';
import {makeYearProject} from './yearProject';
import {yearProfile} from './yearGrading';
export async function createYearStarter(track:ThirdTrack,lesson:ThirdLesson,edition:Edition) {
  const versions=yearProfile(track+'/'+lesson.id).contract.refs;
  const projects=await Promise.all(parts(track,lesson).map((r,i)=>createPractice({...r,edition},{gradingVersion:versions[i].version})));
  if(lesson.id==='C4-01'){
    const p=projects[0];
    startCorrection(p);
    if(edition==='Arduino'){
      const response=await fetch(runtimeAsset('pokusi/library/c4-korekcija.json'));
      if(!response.ok)throw Error('Nedostaje početni program za C4-01.');
      const artifact=await validateArtifact(p,await response.json());
      p.files[S3_BUILD_FILE]=JSON.stringify(artifact);
    }
  }
  return makeYearProject(track,lesson,projects);
}
