import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

// Package the existing Jetūna icon at each platform's required pixel sizes.
class Brand {
 static BufferedImage icon;
 static void write(File path,int size,int padding)throws Exception{
  var out=new BufferedImage(size,size,BufferedImage.TYPE_INT_RGB);
  var g=out.createGraphics();
  g.setColor(new Color(0x153e35));g.fillRect(0,0,size,size);
  g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,RenderingHints.VALUE_INTERPOLATION_BICUBIC);
  g.drawImage(icon,padding,padding,size-2*padding,size-2*padding,null);
  g.dispose();ImageIO.write(out,"png",path);
 }
 public static void main(String[] args)throws Exception{
  icon=ImageIO.read(new File("public/pwa/icon-512.png"));
  if(args[0].equals("android")){
   for(var dir:new File("android/app/src/main/res").listFiles()){
    if(!dir.isDirectory())continue;
    for(var file:dir.listFiles()){
     String name=file.getName();
     if(!name.matches("(ic_launcher(_round|_foreground)?|splash)\\.png"))continue;
     int size=ImageIO.read(file).getWidth();
     write(file,size,name.startsWith("splash")?size*3/8:name.contains("foreground")?size/5:0);
    }
   }
  }else{
   var dir=new File("ios/App/App/Assets.xcassets");
   for(var file:new File(dir,"AppIcon.appiconset").listFiles())if(file.getName().endsWith(".png"))write(file,1024,0);
   for(var file:new File(dir,"Splash.imageset").listFiles())if(file.getName().endsWith(".png"))write(file,2732,1100);
  }
 }
}
