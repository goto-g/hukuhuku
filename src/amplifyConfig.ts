import outputs from '../amplify_outputs.json';
import { parseAmplifyConfig } from 'aws-amplify/utils';

const amplifyConfig = parseAmplifyConfig(outputs);

export default amplifyConfig;
