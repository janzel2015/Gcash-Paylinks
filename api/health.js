module.exports=(req,res)=>res.status(200).json({ok:true,env:{adminPassword:!!(process.env.ADMIN_PASSWORD||process.env.SUPER_ADMIN_PASSWORD),adminMpin:!!process.env.ADMIN_MPIN}});
