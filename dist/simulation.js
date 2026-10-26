export const COLORS = {red:'#e45b4a',amber:'#ecac35',green:'#6caa66',blue:'#558bc1',violet:'#a36ec3',white:'#eae7d6'};
export const CIRCUITS = [
 {id:'blink',name:'Blink an LED',short:'LED circuit',description:'The classic first spark',heading:'A simple spark.',subtitle:'One LED. A world of possibilities.',part:'5 mm LED',partDescription:'A little light, on your terms.',badge:'DIGITAL OUTPUT',parts:4,defaults:{color:'red',on:500,off:500,resistance:220},pins:[['D13','LED anode','Digital output'],['GND','LED cathode','Common ground']],connections:[['D13','220 Ω','LED +'],['GND','LED −','Return']],primary:'led'},
 {id:'button',name:'Push button',short:'Push button',description:'Give your circuit a say',heading:'At your fingertips.',subtitle:'A small push. An instant response.',part:'Tactile button',partDescription:'Press, release, repeat.',badge:'DIGITAL INPUT',parts:5,defaults:{color:'red',resistance:220,mode:'hold',pressed:false},pins:[['D2','Button signal','INPUT_PULLUP'],['D13','LED anode','Digital output'],['GND','Common ground','Button + LED']],primary:'button'},
 {id:'knob',name:'Potentiometer',short:'Potentiometer',description:'Find your own frequency',heading:'A finer kind of control.',subtitle:'Turn the dial. Find your brightness.',part:'10 kΩ potentiometer',partDescription:'Analog input, with a human touch.',badge:'ANALOG INPUT',parts:5,defaults:{color:'amber',value:65,resistance:220},pins:[['A0','Center wiper','Analog input'],['D9','LED anode','PWM output'],['5V','Outer terminal','Supply'],['GND','Outer terminal','Common ground']],primary:'knob'},
 {id:'rgb',name:'RGB LED',short:'RGB colours',description:'A little colour theory',heading:'Make room for colour.',subtitle:'Three channels. Every shade in between.',part:'Common-cathode RGB LED',partDescription:'Mix a colour that feels like you.',badge:'3 × PWM OUTPUT',parts:5,defaults:{red:180,green:65,blue:230,resistance:220},pins:[['D9','Red channel','PWM output'],['D10','Green channel','PWM output'],['D11','Blue channel','PWM output'],['GND','Common cathode','Return']],primary:'led'},
 {id:'distance',name:'Distance sensor',short:'Distance sensor',description:'A sense of what is near',heading:'A sense of space.',subtitle:'Invisible waves. Visible possibilities.',part:'HC-SR04 sensor',partDescription:'A little perspective, in centimetres.',badge:'ULTRASONIC',parts:5,defaults:{distance:28,threshold:20,color:'green',resistance:220},pins:[['D7','TRIG','Trigger output'],['D8','ECHO','Echo input'],['D13','Status LED','Digital output'],['5V / GND','Sensor power','Supply']],primary:'sensor'},
 {id:'servo',name:'Servo motor',short:'Servo motor',description:'Put your ideas in motion',heading:'A little movement.',subtitle:'Set a direction. See where it takes you.',part:'SG90 micro servo',partDescription:'Precise movement in a small package.',badge:'SERVO OUTPUT',parts:3,defaults:{angle:90,sweep:true,speed:45},pins:[['D9','Orange signal wire','Servo control'],['5V','Red power wire','Supply'],['GND','Brown ground wire','Return']],primary:'servo'},
 {id:'buzzer',name:'Piezo buzzer',short:'Make a sound',description:'Let your circuit speak',heading:'Sounds like an idea.',subtitle:'A square wave, with something to say.',part:'Passive piezo buzzer',partDescription:'Turn a frequency into a feeling.',badge:'TONE OUTPUT',parts:3,defaults:{frequency:440,volume:30,pulse:500},pins:[['D8','Buzzer +','Tone output'],['GND','Buzzer −','Return']],primary:'buzzer'}
];
export const getCircuit=id=>CIRCUITS.find(c=>c.id===id)||CIRCUITS[0];
export function normalizeValues(id, input={}) {
 const c=getCircuit(id),v={...c.defaults};
 for(const key of Object.keys(v)) {
  if(typeof v[key]==='number' && Number.isFinite(Number(input[key])))v[key]=Number(input[key]);
  if(typeof v[key]==='boolean' && typeof input[key]==='boolean')v[key]=input[key];
  if(key==='color' && input.color in COLORS)v.color=input.color;
  if(key==='mode' && ['hold','toggle'].includes(input.mode))v.mode=input.mode;
 }
 const bounds={on:[50,2000],off:[50,2000],value:[0,100],red:[0,255],green:[0,255],blue:[0,255],distance:[5,100],threshold:[5,60],angle:[0,180],speed:[10,100],frequency:[100,2000],volume:[0,100],pulse:[100,1200]};
 for(const [key,[min,max]] of Object.entries(bounds))if(key in v)v[key]=Math.min(max,Math.max(min,Math.round(v[key])));
 if('resistance' in v && ![220,1000,10000].includes(v.resistance))v.resistance=220;
 return v;
}
export class CircuitSimulation {
 constructor(id,values){this.id=id;this.values=values;this.reset();}
 reset(){this.elapsed=0;this.latched=false;this.lastPressed=false;this.lastOutput=null;this.lastLogTime=-Infinity;this.output={led:0,pin:0,analog:0,angle:90,frequency:0};}
 step(deltaMs,inputs={}) {
  this.elapsed+=Math.max(0,Math.min(100,deltaMs));const v=this.values;let log=null,o={led:0,pin:0,analog:0,angle:v.angle??90,frequency:0};
  if(this.id==='blink'){o.pin=+(this.elapsed%(v.on+v.off)<v.on);o.led=o.pin*Math.pow(220/v.resistance,.55);}
  if(this.id==='button'){const pressed=!!inputs.pressed;if(pressed&&!this.lastPressed&&v.mode==='toggle')this.latched=!this.latched;this.lastPressed=pressed;o.pin=+(v.mode==='toggle'?this.latched:pressed);o.led=o.pin;}
  if(this.id==='knob'){o.analog=Math.round(v.value/100*1023);o.pin=Math.round(v.value/100*255);o.led=v.value/100;}
  if(this.id==='rgb'){o.rgb=[v.red,v.green,v.blue];o.led=Math.max(...o.rgb)/255;o.pin=Math.round(o.led*255);}
  if(this.id==='distance'){o.distance=v.distance;o.pin=+(v.distance<v.threshold);o.led=o.pin;}
  if(this.id==='servo'){const travel=(this.elapsed/1000*v.speed)%320;o.angle=v.sweep?10+(travel<=160?travel:320-travel):v.angle;o.pin=1;}
  if(this.id==='buzzer'){o.pin=+(this.elapsed%(v.pulse*2)<v.pulse);o.frequency=o.pin?v.frequency:0;}
  const signature=this.id==='servo'?Math.round(o.angle/10):this.id==='rgb'?o.rgb.join(','):this.id==='distance'?`${o.distance}:${o.pin}`:`${o.pin}:${o.analog}`;
  if((signature!==this.lastOutput&&this.elapsed-this.lastLogTime>75)||(['knob','distance','servo','rgb'].includes(this.id)&&this.elapsed-this.lastLogTime>=1000)) {
   const messages={blink:`D13 → ${o.pin?'HIGH':'LOW'}`,button:`D2 → ${inputs.pressed?'PRESSED':'RELEASED'}  ·  LED ${o.pin?'ON':'OFF'}`,knob:`A0: ${o.analog}  →  PWM: ${o.pin}`,rgb:`RGB: ${v.red}, ${v.green}, ${v.blue}`,distance:`Distance: ${v.distance} cm  ·  ${o.pin?'NEAR':'CLEAR'}`,servo:`Servo: ${Math.round(o.angle)}°`,buzzer:o.pin?`Tone: ${v.frequency} Hz`:'Tone: silent'};
   log=messages[this.id];this.lastLogTime=this.elapsed;this.lastOutput=signature;
  }
  this.output=o;return {output:o,log};
 }
}
export function sketchFor(id,v) {
 const header='// Made in Arduino Studio\n';
 const sketches={
 blink:`const int LED_PIN = 13;\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  Serial.println("LED ON");\n  delay(${v.on});\n  digitalWrite(LED_PIN, LOW);\n  Serial.println("LED OFF");\n  delay(${v.off});\n}`,
 button:`const int BUTTON = 2;\nconst int LED = 13;\n${v.mode==='toggle'?'bool lit = false;\nbool wasPressed = false;\n':''}\nvoid setup() {\n  pinMode(BUTTON, INPUT_PULLUP);\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  bool pressed = !digitalRead(BUTTON);\n${v.mode==='toggle'?'  if (pressed && !wasPressed) {\n    lit = !lit;\n    digitalWrite(LED, lit);\n  }\n  wasPressed = pressed;\n  delay(30);':'  digitalWrite(LED, pressed);'}\n}`,
 knob:`const int POT = A0;\nconst int LED = 9;\n\nvoid setup() {\n  pinMode(LED, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int value = analogRead(POT);\n  int brightness = map(value, 0, 1023, 0, 255);\n  analogWrite(LED, brightness);\n  Serial.println(value);\n  delay(20);\n}`,
 rgb:`const int RED = 9;\nconst int GREEN = 10;\nconst int BLUE = 11;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(RED, ${v.red});\n  analogWrite(GREEN, ${v.green});\n  analogWrite(BLUE, ${v.blue});\n}`,
 distance:`const int TRIG = 7, ECHO = 8;\nconst int LED = 13;\n\nvoid setup() {\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n  pinMode(LED, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  float cm = pulseIn(ECHO, HIGH, 30000) / 58.0;\n  digitalWrite(LED, cm > 0 && cm < ${v.threshold});\n  Serial.println(cm);\n  delay(100);\n}`,
 servo:`#include <Servo.h>\nServo motor;\n\nvoid setup() {\n  motor.attach(9);\n}\n\nvoid loop() {\n${v.sweep?`  for (int a = 10; a <= 170; a++) {\n    motor.write(a);\n    delay(${Math.round(1000/v.speed)});\n  }\n  for (int a = 170; a >= 10; a--) {\n    motor.write(a);\n    delay(${Math.round(1000/v.speed)});\n  }`:`  motor.write(${v.angle});\n  delay(20);`}\n}`,
 buzzer:`const int BUZZER = 8;\n\nvoid setup() {\n  pinMode(BUZZER, OUTPUT);\n}\n\nvoid loop() {\n  tone(BUZZER, ${v.frequency});\n  delay(${v.pulse});\n  noTone(BUZZER);\n  delay(${v.pulse});\n}`
 };return header+sketches[id];
}
